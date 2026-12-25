import { DestroyRef, Injectable, computed, inject, signal } from "@angular/core";
import {
  CameraSignalOutput,
  ClassifierOutput,
  ErrorDiagnosis,
  FocusLessonMeta,
  ImplicitRootCauseResult,
  ImplicitSignals,
  OcularStepResult,
  OcularZoneTrackerState,
  SyntaxSentinelResult,
  SyntaxSentinelState,
  calibrateEditorZone,
  calibrateQuestionZone,
  classifyBoredomAndCognitiveLoad,
  createOcularZoneTracker,
  createSyntaxSentinel,
  diagnoseErrorRootCause,
  evaluateGhostMatch,
  evaluateSyntaxSentinel,
  inferImplicitRootCause,
  playCalmNudgeTone,
  playSentinelSensoryCue,
  stepOcularZoneTracker
} from "../focus-ai";

export interface ActiveRescueState {
  category: string;
  message: string;
  triggeredAt: number;
}

@Injectable({ providedIn: "root" })
export class FocusAiService {
  private readonly destroyRef = inject(DestroyRef);

  // Active lesson & Syntax Sentinel
  readonly activeLessonId = signal("");
  private sentinel: SyntaxSentinelState = createSyntaxSentinel();
  private insertedChars = 0;
  private deletedChars = 0;
  readonly keystrokes = signal(0);
  readonly backspaceRatio = signal(0);
  readonly activeRescue = signal<ActiveRescueState | null>(null);
  readonly lastDiagnosis = signal<ErrorDiagnosis | null>(null);

  // Sensory feedback
  readonly sensoryEnabled = signal(true);

  // Blur Curtain + 3 Regression Shields
  readonly curtainActive = signal(false);
  readonly peeking = signal(false);
  readonly shieldsRemaining = signal(3);
  readonly isBlurred = computed(() => this.curtainActive() && !this.peeking());
  private peekTimer: ReturnType<typeof setTimeout> | null = null;

  // Sensor-free telemetry (ImplicitSignals)
  readonly cognitiveState = signal<ImplicitRootCauseResult | null>(null);
  readonly cognitiveClass = signal<ClassifierOutput | null>(null);
  private failedRuns = 0;
  private hintsUsed = 0;
  private sameErrorStreak = 0;
  private lastErrorCategory = "";
  private abandonedAttempts = 0;
  private reReadCount = 0;
  private scrollRoamingScore = 0;
  private tabSwitchCount = 0;
  private idleSec = 0;
  private charsTypedSinceRun = 0;
  private lastActivityMs = Date.now();
  private lastScrollY = 0;
  private lastScrollMs = 0;
  private idleTimer: ReturnType<typeof setInterval> | null = null;

  // Camera & Model 5 (Ocular Zone Tracker)
  readonly cameraEnabled = signal(false);
  readonly ocularTracker: OcularZoneTrackerState = createOcularZoneTracker();
  readonly liveMetrics = signal<CameraSignalOutput | null>(null);
  readonly ocularZone = signal<OcularStepResult["zone"]>("uncalibrated");
  readonly verifiedReReads = signal(0);
  readonly questionCalibrated = signal(false);
  readonly editorCalibrated = signal(false);

  // Ghost-Text Shadow Typing
  readonly ghostEnabled = signal(false);
  readonly ghostOpacity = signal(0.35);
  readonly ghostMatchPct = signal(0);
  readonly ghostComplete = signal(false);

  constructor() {
    this.setupTelemetryListeners();
    this.destroyRef.onDestroy(() => {
      this.clearPeekTimer();
      this.teardownTelemetryListeners();
    });
  }

  markActivity(): void {
    this.lastActivityMs = Date.now();
    this.idleSec = 0;
  }

  private readonly onUserInteraction = (): void => {
    this.markActivity();
  };

  private readonly onVisibilityChange = (): void => {
    if (typeof document !== "undefined" && document.hidden) {
      this.tabSwitchCount += 1;
      this.recomputeCognitiveState();
    } else {
      this.markActivity();
    }
  };

  private readonly onScroll = (): void => {
    if (typeof window === "undefined") return;
    const now = Date.now();
    const y = window.scrollY;
    const dt = Math.max(16, now - this.lastScrollMs);
    const dy = Math.abs(y - this.lastScrollY);
    this.lastScrollY = y;
    this.lastScrollMs = now;
    this.lastActivityMs = now;
    this.idleSec = 0;
    const speedPxPerSec = (dy / dt) * 1000;
    if (speedPxPerSec > 1100) {
      this.scrollRoamingScore = Math.min(100, this.scrollRoamingScore + 12);
    } else {
      this.scrollRoamingScore = Math.max(0, this.scrollRoamingScore - 2);
    }
  };

  private setupTelemetryListeners(): void {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    this.lastScrollY = window.scrollY;
    this.lastScrollMs = Date.now();
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    window.addEventListener("scroll", this.onScroll, { passive: true });
    window.addEventListener("pointerdown", this.onUserInteraction, { passive: true });
    window.addEventListener("keydown", this.onUserInteraction, { passive: true });
    window.addEventListener("change", this.onUserInteraction, { passive: true });
    window.addEventListener("popstate", this.onUserInteraction, { passive: true });
    this.idleTimer = setInterval(() => {
      this.idleSec = Math.max(0, Math.round((Date.now() - this.lastActivityMs) / 1000));
      this.scrollRoamingScore = Math.max(0, this.scrollRoamingScore - 3);
      this.recomputeCognitiveState();
    }, 5000);
  }

  private teardownTelemetryListeners(): void {
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVisibilityChange);
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("scroll", this.onScroll);
      window.removeEventListener("pointerdown", this.onUserInteraction);
      window.removeEventListener("keydown", this.onUserInteraction);
      window.removeEventListener("change", this.onUserInteraction);
      window.removeEventListener("popstate", this.onUserInteraction);
    }
    if (this.idleTimer !== null) {
      clearInterval(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private clearPeekTimer(): void {
    if (this.peekTimer !== null) {
      clearTimeout(this.peekTimer);
      this.peekTimer = null;
    }
  }

  resetForLesson(lessonId: string): void {
    this.clearPeekTimer();
    this.activeLessonId.set(lessonId);
    this.sentinel = createSyntaxSentinel();
    this.insertedChars = 0;
    this.deletedChars = 0;
    this.keystrokes.set(0);
    this.backspaceRatio.set(0);
    this.activeRescue.set(null);
    this.lastDiagnosis.set(null);
    this.shieldsRemaining.set(3);
    this.curtainActive.set(false);
    this.peeking.set(false);
    this.ghostMatchPct.set(0);
    this.ghostComplete.set(false);
    this.failedRuns = 0;
    this.hintsUsed = 0;
    this.sameErrorStreak = 0;
    this.lastErrorCategory = "";
    this.abandonedAttempts = 0;
    this.reReadCount = 0;
    this.scrollRoamingScore = 0;
    this.tabSwitchCount = 0;
    this.idleSec = 0;
    this.charsTypedSinceRun = 0;
    this.lastActivityMs = Date.now();
    this.cognitiveState.set(null);
    this.cognitiveClass.set(null);
  }

  recordEditorDelta(insertedChars: number, deletedChars: number): void {
    const ins = Math.max(0, insertedChars);
    const del = Math.max(0, deletedChars);
    this.insertedChars += ins;
    this.deletedChars += del;
    const total = this.insertedChars + this.deletedChars;
    this.keystrokes.set(total);
    this.backspaceRatio.set(total > 0 ? Math.min(100, Math.round((this.deletedChars / total) * 100)) : 0);
    this.charsTypedSinceRun += ins;
    this.idleSec = 0;
    this.lastActivityMs = Date.now();
  }

  onFailedAttempt(code: string, lesson: FocusLessonMeta): SyntaxSentinelResult {
    const diagnosis = diagnoseErrorRootCause(code, lesson);
    this.lastDiagnosis.set(diagnosis);
    this.failedRuns += 1;
    if (diagnosis.category === this.lastErrorCategory) {
      this.sameErrorStreak += 1;
    } else {
      this.lastErrorCategory = diagnosis.category;
      this.sameErrorStreak = 1;
    }
    this.charsTypedSinceRun = 0;
    this.lastActivityMs = Date.now();
    this.idleSec = 0;

    const result = evaluateSyntaxSentinel(this.sentinel, {
      category: diagnosis.category,
      keystrokes: this.keystrokes(),
      backspaceRatio: this.backspaceRatio(),
      nowMs: Date.now()
    });

    if (result.trigger) {
      this.activeRescue.set({
        category: result.category ?? diagnosis.category,
        message: result.message ?? diagnosis.message,
        triggeredAt: Date.now()
      });
      playSentinelSensoryCue(this.sensoryEnabled());
    }

    this.recomputeCognitiveState();
    return result;
  }

  clearRescue(): void {
    this.activeRescue.set(null);
  }

  toggleSensory(): void {
    this.sensoryEnabled.update(v => !v);
  }

  toggleCurtain(): void {
    this.markActivity();
    const next = !this.curtainActive();
    this.curtainActive.set(next);
    if (!next) {
      this.clearPeekTimer();
      this.peeking.set(false);
    }
  }

  triggerPeek(durationMs = 2500): void {
    this.markActivity();
    this.clearPeekTimer();
    this.peeking.set(true);
    this.peekTimer = setTimeout(() => {
      this.peeking.set(false);
      this.peekTimer = null;
    }, durationMs);
  }

  consumeShieldOnReferenceOpen(): void {
    this.markActivity();
    if (!this.curtainActive() || this.peeking()) return;
    this.shieldsRemaining.update(v => Math.max(0, v - 1));
    this.reReadCount += 1;
    playCalmNudgeTone(this.sensoryEnabled());
    this.recomputeCognitiveState();
  }

  noteHintUsed(): void {
    this.markActivity();
    this.hintsUsed += 1;
    this.recomputeCognitiveState();
  }

  setCameraEnabled(enabled: boolean): void {
    this.cameraEnabled.set(enabled);
    if (!enabled) {
      this.liveMetrics.set(null);
    }
  }

  toggleCamera(): void {
    this.setCameraEnabled(!this.cameraEnabled());
  }

  updateLiveMetrics(metrics: CameraSignalOutput, nowMs = Date.now()): OcularStepResult {
    this.liveMetrics.set(metrics);
    const step = stepOcularZoneTracker(this.ocularTracker, {
      irisY: metrics.irisY,
      headPitch: metrics.pitchDeg,
      isBlinking: metrics.isBlinking,
      nowMs
    });
    this.ocularZone.set(step.zone);
    if (step.event === "verified_reread") {
      this.verifiedReReads.set(this.ocularTracker.verifiedReReads);
      this.reReadCount += 1;
      this.recomputeCognitiveState();
    }
    return step;
  }

  calibrateQuestion(): boolean {
    const m = this.liveMetrics();
    if (!m || m.irisY === null) return false;
    calibrateQuestionZone(this.ocularTracker, m.irisY, m.pitchDeg);
    this.questionCalibrated.set(true);
    return true;
  }

  calibrateEditor(): boolean {
    const m = this.liveMetrics();
    if (!m || m.irisY === null) return false;
    calibrateEditorZone(this.ocularTracker, m.irisY, m.pitchDeg);
    this.editorCalibrated.set(true);
    return true;
  }

  toggleGhost(): void {
    this.ghostEnabled.update(v => !v);
  }

  setGhostOpacity(value: number): void {
    const clamped = Math.min(0.65, Math.max(0.15, value));
    this.ghostOpacity.set(Math.round(clamped * 100) / 100);
  }

  updateGhostMatch(typed: string, target: string): void {
    this.markActivity();
    const match = evaluateGhostMatch(typed, target);
    this.ghostMatchPct.set(match.pct);
    this.ghostComplete.set(match.isComplete);
  }

  recomputeCognitiveState(): void {
    const metrics = this.liveMetrics();
    const signals: ImplicitSignals = {
      failedRuns: this.failedRuns,
      hintsUsed: this.hintsUsed,
      sameErrorStreak: this.sameErrorStreak,
      abandonedAttempts: this.abandonedAttempts,
      reReadCount: this.reReadCount,
      backspaceRatio: this.backspaceRatio(),
      scrollRoamingScore: this.scrollRoamingScore,
      charsTypedSinceRun: this.charsTypedSinceRun,
      tabSwitchCount: this.tabSwitchCount,
      idleSec: this.idleSec,
      camFurrow: metrics?.furrowPct,
      camGazeOff: metrics ? Math.max(0, 100 - metrics.focusPct) : undefined
    };
    this.cognitiveState.set(inferImplicitRootCause(signals));
    this.cognitiveClass.set(
      classifyBoredomAndCognitiveLoad({
        scrollRoaming: this.scrollRoamingScore,
        backtracks: this.reReadCount,
        backspaceRatio: this.backspaceRatio(),
        failedRuns: this.failedRuns,
        tabSwitches: this.tabSwitchCount,
        browFurrow: metrics?.furrowPct,
        gazeOffPct: metrics ? Math.max(0, 100 - metrics.focusPct) : undefined
      })
    );
  }
}
