import { Component, DestroyRef, ElementRef, ViewChild, effect, inject, signal } from "@angular/core";
import {
  CameraSignalState,
  MEDIAPIPE_CONFIG,
  NormalizedLandmark,
  computeVideoRect,
  createCameraSignalState,
  drawDenseFaceMesh,
  evaluateLiveCameraSignals,
  stopMediaStreamSafely
} from "../../../core/focus-ai";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { FocusAiService } from "../../../core/services/focus-ai.service";

interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

interface FaceLandmarkerResult {
  faceLandmarks?: NormalizedLandmark[][];
  faceBlendshapes?: Array<{ categories: BlendshapeCategory[] }>;
  facialTransformationMatrixes?: Array<{ data: Float32Array | number[] }>;
}

interface FaceLandmarkerLike {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): FaceLandmarkerResult;
  close(): void;
}

interface MediaPipeVisionModule {
  FilesetResolver: {
    forVisionTasks(wasmRoot: string): Promise<unknown>;
  };
  FaceLandmarker: {
    createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<FaceLandmarkerLike>;
  };
}

type VideoWithVfc = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

@Component({
  selector: "learnstep-floating-camera-pip",
  templateUrl: "./floating-camera-pip.component.html",
  styleUrl: "./floating-camera-pip.component.css"
})
export class FloatingCameraPipComponent {
  readonly focusAi = inject(FocusAiService);
  readonly a = inject(AppearancePreferencesService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild("videoEl") videoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild("canvasEl") canvasRef?: ElementRef<HTMLCanvasElement>;

  readonly minimized = signal(false);
  readonly status = signal<"idle" | "loading" | "active" | "error">("idle");
  readonly errorText = signal("");
  readonly pos = signal({ x: 18, y: 18 });
  readonly calibrationMsg = signal("");

  private stream: MediaStream | null = null;
  private landmarker: FaceLandmarkerLike | null = null;
  private camState: CameraSignalState = createCameraSignalState();
  private rafId: number | null = null;
  private vfcId: number | null = null;
  private activeRun = 0;
  private lastVideoTs = -1;
  private lastDetectAt = 0;
  private cleanupTrackListeners: (() => void) | null = null;

  private dragging = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  constructor() {
    effect(() => {
      if (this.focusAi.cameraEnabled()) {
        void this.startCamera();
      } else {
        this.stopCamera();
      }
    });

    this.destroyRef.onDestroy(() => {
      this.stopCamera();
    });
  }

  private async startCamera(): Promise<void> {
    const runId = ++this.activeRun;
    this.stopCameraTracksOnly();
    this.lastVideoTs = -1;
    this.lastDetectAt = 0;
    this.errorText.set("");
    this.calibrationMsg.set("");
    this.status.set("loading");
    this.camState = createCameraSignalState();

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.status.set("error");
      this.errorText.set(this.a.text("المتصفح لا يدعم الكاميرا المحلية.", "Browser does not support local camera."));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15, max: 24 }
        },
        audio: false
      });

      if (runId !== this.activeRun || !this.focusAi.cameraEnabled() || this.destroyRef.destroyed) {
        stopMediaStreamSafely(stream);
        return;
      }

      this.stream = stream;
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const onTrackInterrupted = (): void => {
          if (runId !== this.activeRun || this.destroyRef.destroyed || !this.focusAi.cameraEnabled()) return;
          this.stopCameraTracksOnly();
          this.status.set("error");
          this.errorText.set(
            this.a.text(
              "انقطع بث الكاميرا من تعريف الجهاز.",
              "Camera stream was interrupted by the device driver."
            )
          );
        };
        videoTrack.addEventListener("ended", onTrackInterrupted);
        videoTrack.addEventListener("mute", onTrackInterrupted);
        this.cleanupTrackListeners = () => {
          videoTrack.removeEventListener("ended", onTrackInterrupted);
          videoTrack.removeEventListener("mute", onTrackInterrupted);
        };
      }

      const video = this.videoRef?.nativeElement;
      if (!video) {
        this.stopCameraTracksOnly();
        return;
      }

      video.srcObject = stream;
      await video.play();

      const mp = (await import(/* @vite-ignore */ MEDIAPIPE_CONFIG.esmUrl)) as MediaPipeVisionModule;
      if (runId !== this.activeRun || !this.focusAi.cameraEnabled() || this.destroyRef.destroyed) {
        this.stopCameraTracksOnly();
        return;
      }

      const fileset = await mp.FilesetResolver.forVisionTasks(MEDIAPIPE_CONFIG.wasmRoot);
      const commonOptions = {
        runningMode: "VIDEO",
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        numFaces: 1
      };
      let landmarker: FaceLandmarkerLike;
      try {
        landmarker = await mp.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MEDIAPIPE_CONFIG.modelAssetPath, delegate: "GPU" },
          ...commonOptions
        });
      } catch {
        landmarker = await mp.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MEDIAPIPE_CONFIG.modelAssetPath, delegate: "CPU" },
          ...commonOptions
        });
      }

      if (runId !== this.activeRun || !this.focusAi.cameraEnabled() || this.destroyRef.destroyed) {
        landmarker.close();
        this.stopCameraTracksOnly();
        return;
      }

      this.landmarker = landmarker;
      this.status.set("active");
      this.scheduleNextFrame(runId);
    } catch {
      if (runId !== this.activeRun) return;
      this.stopCameraTracksOnly();
      this.status.set("error");
      this.errorText.set(
        this.a.text(
          "تعذّر تشغيل الكاميرا أو تحميل MediaPipe محلياً.",
          "Could not start local camera or load MediaPipe."
        )
      );
    }
  }

  private scheduleNextFrame(runId: number): void {
    const video = this.videoRef?.nativeElement as VideoWithVfc | undefined;
    if (!video || runId !== this.activeRun || !this.focusAi.cameraEnabled()) return;

    if (typeof video.requestVideoFrameCallback === "function") {
      this.vfcId = video.requestVideoFrameCallback((now) => this.processFrame(runId, now));
    } else {
      this.rafId = requestAnimationFrame((now) => this.processFrame(runId, now));
    }
  }

  private processFrame(runId: number, nowMs: number): void {
    if (runId !== this.activeRun || !this.focusAi.cameraEnabled() || this.destroyRef.destroyed) return;
    const video = this.videoRef?.nativeElement;
    const canvas = this.canvasRef?.nativeElement;
    const landmarker = this.landmarker;

    if ((typeof document !== "undefined" && document.hidden) || !video || video.videoWidth === 0) {
      this.scheduleNextFrame(runId);
      return;
    }

    if (nowMs - this.lastDetectAt < 85) {
      this.scheduleNextFrame(runId);
      return;
    }

    if (video && canvas && landmarker && video.readyState >= 2) {
      this.lastDetectAt = nowMs;
      const cw = canvas.clientWidth || 260;
      const ch = canvas.clientHeight || 180;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const ts = Math.max(nowMs, this.lastVideoTs + 1);
        this.lastVideoTs = ts;
        try {
          const result = landmarker.detectForVideo(video, ts);
          const lm = result.faceLandmarks?.[0];
          if (lm) {
            const rect = computeVideoRect(video.videoWidth, video.videoHeight, canvas.width, canvas.height);
            drawDenseFaceMesh(ctx, lm, rect);

            const blendshapes: Record<string, number> = {};
            for (const cat of result.faceBlendshapes?.[0]?.categories ?? []) {
              blendshapes[cat.categoryName] = cat.score;
            }
            const matrix = result.facialTransformationMatrixes?.[0]?.data ?? null;
            const out = evaluateLiveCameraSignals(this.camState, blendshapes, matrix, Date.now(), lm);
            this.focusAi.updateLiveMetrics(out, Date.now());
          }
        } catch {
          // Skip corrupted frame so the camera loop stays alive
        }
      }
    }

    this.scheduleNextFrame(runId);
  }

  private cancelLoop(): void {
    const video = this.videoRef?.nativeElement as VideoWithVfc | undefined;
    if (this.vfcId !== null && video?.cancelVideoFrameCallback) {
      video.cancelVideoFrameCallback(this.vfcId);
    }
    this.vfcId = null;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private stopCameraTracksOnly(): void {
    this.cancelLoop();
    if (this.cleanupTrackListeners) {
      this.cleanupTrackListeners();
      this.cleanupTrackListeners = null;
    }
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // Ignore already closed landmarker
      }
      this.landmarker = null;
    }
    const video = this.videoRef?.nativeElement;
    if (video) {
      video.srcObject = null;
    }
    stopMediaStreamSafely(this.stream);
    this.stream = null;
  }

  stopCamera(): void {
    this.activeRun += 1;
    this.lastVideoTs = -1;
    this.lastDetectAt = 0;
    this.stopCameraTracksOnly();
    this.status.set("idle");
  }

  restartCamera(): void {
    if (!this.focusAi.cameraEnabled()) {
      this.focusAi.setCameraEnabled(true);
    } else {
      void this.startCamera();
    }
  }

  close(): void {
    this.stopCamera();
    this.focusAi.setCameraEnabled(false);
  }

  toggleMinimize(): void {
    this.minimized.update(v => !v);
  }

  calibrateQuestion(): void {
    const ok = this.focusAi.calibrateQuestion();
    this.calibrationMsg.set(
      ok
        ? this.a.text("تمت معايرة منطقة السؤال.", "Question zone calibrated.")
        : this.a.text("انظر نحو الكاميرا أولاً.", "Look toward the camera first.")
    );
  }

  calibrateEditor(): void {
    const ok = this.focusAi.calibrateEditor();
    this.calibrationMsg.set(
      ok
        ? this.a.text("تمت معايرة منطقة المحرر.", "Editor zone calibrated.")
        : this.a.text("انظر نحو الكاميرا أولاً.", "Look toward the camera first.")
    );
  }

  onPointerDown(event: PointerEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;
    this.dragging = true;
    const current = this.pos();
    this.dragOffsetX = event.clientX - current.x;
    this.dragOffsetY = event.clientY - current.y;
    (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.dragging || typeof window === "undefined") return;
    const w = this.minimized() ? 220 : 284;
    const h = this.minimized() ? 48 : 300;
    const x = Math.min(Math.max(8, event.clientX - this.dragOffsetX), Math.max(8, window.innerWidth - w - 8));
    const y = Math.min(Math.max(8, event.clientY - this.dragOffsetY), Math.max(8, window.innerHeight - h - 8));
    this.pos.set({ x: Math.round(x), y: Math.round(y) });
  }

  onPointerUp(event: PointerEvent): void {
    this.dragging = false;
    (event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId);
  }
}
