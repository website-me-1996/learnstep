/**
 * Model 1: Local Opt-In Vision-Ocular Engine (MediaPipe 478-pt Face Landmarker)
 * 100% in-browser execution — zero frames leave the user's device.
 * Includes pixel-perfect object-contain projection, dense 478 landmark + contour + iris overlay,
 * blink/gaze/furrow/head-pitch signal extraction, and instant stream teardown.
 */

import { computeNormalizedIrisY } from './ocular-zone.engine';
import { CameraSignalOutput, CameraSignalState, NormalizedLandmark } from './types';

export const MEDIAPIPE_CONFIG = {
  esmUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs',
  esmSri: 'sha256-QPQSPfzXXPpYrdBGkZzG9S/eZvAJ/1gpl8CbpUxronw=',
  wasmRoot: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm',
  wasmLoaderUrl:
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm/vision_wasm_internal.js',
  wasmLoaderSri: 'sha256-SpfiUgulBsaA7Na6as+xRoiK+g4nRtV/IFNSvG67gus=',
  wasmBinaryUrl:
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm/vision_wasm_internal.wasm',
  wasmBinarySri: 'sha256-8A7Ecx+qI7PnFNAOiNTRDi31wKQn06K0rm41Jv3RTvc=',
  wasmNoSimdLoaderUrl:
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm/vision_wasm_nosimd_internal.js',
  wasmNoSimdLoaderSri: 'sha256-kn3ve0ZcUbhuSzBg+TZGrKTicSH0uPwEg3huQH6pzx8=',
  wasmNoSimdBinaryUrl:
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm/vision_wasm_nosimd_internal.wasm',
  wasmNoSimdBinarySri: 'sha256-OCHqmx9/uMVJ7yoGTvXIV1C/N1xUWkn9buoN9EqV8fQ=',
  modelAssetPath:
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  modelAssetSri: 'sha256-ZBhOIpsmMQe8K4BMZiXbE0H/K7cxh0sLzC/mVE4Lyf8=',
} as const;

export interface MediaPipeVisionModuleLike {
  FilesetResolver: {
    isSimdSupported?: () => Promise<boolean>;
    forVisionTasks(wasmRoot: string): Promise<unknown>;
  };
  FaceLandmarker: {
    createFromOptions<T = unknown>(fileset: unknown, options: Record<string, unknown>): Promise<T>;
  };
}

export async function verifySha256Integrity(bytes: ArrayBuffer, expectedSri: string): Promise<void> {
  if (!expectedSri.startsWith('sha256-')) {
    throw new Error('Unsupported SRI algorithm');
  }
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API unavailable for SRI verification');
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  let binary = '';
  for (let i = 0; i < digest.length; i++) {
    binary += String.fromCharCode(digest[i]);
  }
  const actualSri = `sha256-${btoa(binary)}`;
  if (actualSri !== expectedSri) {
    throw new Error(`SRI mismatch: expected ${expectedSri}, got ${actualSri}`);
  }
}

async function fetchVerifiedBuffer(url: string, integrity: string): Promise<ArrayBuffer> {
  const response = await fetch(url, { integrity, mode: 'cors' });
  if (!response.ok) {
    throw new Error(`Failed to fetch verified MediaPipe asset (${response.status}): ${url}`);
  }
  const buffer = await response.arrayBuffer();
  await verifySha256Integrity(buffer, integrity);
  return buffer;
}

export async function loadVerifiedMediaPipeVision<
  TModule extends MediaPipeVisionModuleLike = MediaPipeVisionModuleLike,
>(): Promise<{
  mp: TModule;
  fileset: { wasmLoaderPath: string; wasmBinaryPath: string };
  modelAssetBuffer: Uint8Array;
  revoke: () => void;
}> {
  const esmBuffer = await fetchVerifiedBuffer(MEDIAPIPE_CONFIG.esmUrl, MEDIAPIPE_CONFIG.esmSri);
  const esmBlobUrl = URL.createObjectURL(new Blob([esmBuffer], { type: 'text/javascript' }));
  let mp: TModule;
  try {
    mp = (await import(/* @vite-ignore */ esmBlobUrl)) as TModule;
  } finally {
    URL.revokeObjectURL(esmBlobUrl);
  }

  const simdSupported =
    typeof mp.FilesetResolver.isSimdSupported === 'function'
      ? await mp.FilesetResolver.isSimdSupported()
      : true;

  const loaderUrl = simdSupported
    ? MEDIAPIPE_CONFIG.wasmLoaderUrl
    : MEDIAPIPE_CONFIG.wasmNoSimdLoaderUrl;
  const loaderSri = simdSupported
    ? MEDIAPIPE_CONFIG.wasmLoaderSri
    : MEDIAPIPE_CONFIG.wasmNoSimdLoaderSri;
  const binaryUrl = simdSupported
    ? MEDIAPIPE_CONFIG.wasmBinaryUrl
    : MEDIAPIPE_CONFIG.wasmNoSimdBinaryUrl;
  const binarySri = simdSupported
    ? MEDIAPIPE_CONFIG.wasmBinarySri
    : MEDIAPIPE_CONFIG.wasmNoSimdBinarySri;

  const [loaderBuffer, binaryBuffer, modelBuffer] = await Promise.all([
    fetchVerifiedBuffer(loaderUrl, loaderSri),
    fetchVerifiedBuffer(binaryUrl, binarySri),
    fetchVerifiedBuffer(MEDIAPIPE_CONFIG.modelAssetPath, MEDIAPIPE_CONFIG.modelAssetSri),
  ]);

  const wasmLoaderPath = URL.createObjectURL(new Blob([loaderBuffer], { type: 'text/javascript' }));
  const wasmBinaryPath = URL.createObjectURL(new Blob([binaryBuffer], { type: 'application/wasm' }));

  return {
    mp,
    fileset: { wasmLoaderPath, wasmBinaryPath },
    modelAssetBuffer: new Uint8Array(modelBuffer),
    revoke: () => {
      URL.revokeObjectURL(wasmLoaderPath);
      URL.revokeObjectURL(wasmBinaryPath);
    },
  };
}

export interface VideoRect {
  ox: number;
  oy: number;
  rw: number;
  rh: number;
}

/**
 * Pixel-perfect object-contain coordinate projection so landmarks never drift on resize or aspect mismatch.
 */
export function computeVideoRect(
  videoWidth: number,
  videoHeight: number,
  canvasWidth: number,
  canvasHeight: number
): VideoRect {
  if (!videoWidth || !videoHeight) {
    return { ox: 0, oy: 0, rw: canvasWidth, rh: canvasHeight };
  }
  const vRatio = videoWidth / videoHeight;
  const cRatio = canvasWidth / canvasHeight;
  let rw = canvasWidth;
  let rh = canvasHeight;
  let ox = 0;
  let oy = 0;
  if (vRatio > cRatio) {
    rh = canvasWidth / vRatio;
    oy = (canvasHeight - rh) / 2;
  } else {
    rw = canvasHeight * vRatio;
    ox = (canvasWidth - rw) / 2;
  }
  return { ox, oy, rw, rh };
}

const ANATOMICAL_CONTOURS: Array<{ idx: number[]; color: string; lineWidth: number }> = [
  // Face oval
  {
    idx: [
      10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
      148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10,
    ],
    color: 'rgba(43,176,127,0.75)',
    lineWidth: 1.2,
  },
  // Left & Right Eyes
  {
    idx: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 33],
    color: '#38bdf8',
    lineWidth: 1.3,
  },
  {
    idx: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466, 263],
    color: '#38bdf8',
    lineWidth: 1.3,
  },
  // Lips
  {
    idx: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61],
    color: '#bbf268',
    lineWidth: 1.3,
  },
  // Eyebrows
  { idx: [70, 63, 105, 66, 107], color: '#e2e8f0', lineWidth: 1.2 },
  { idx: [300, 293, 334, 296, 336], color: '#e2e8f0', lineWidth: 1.2 },
];

/**
 * Draws all 478 dense facial landmarks + anatomical contours + glowing amber iris rings (468 & 473).
 */
export function drawDenseFaceMesh(
  ctx: CanvasRenderingContext2D,
  lm: NormalizedLandmark[],
  rect: VideoRect
): void {
  // 478 dense dots
  ctx.fillStyle = 'rgba(187, 242, 104, 0.82)';
  for (let i = 0; i < lm.length; i++) {
    ctx.fillRect(rect.ox + lm[i].x * rect.rw - 0.8, rect.oy + lm[i].y * rect.rh - 0.8, 1.6, 1.6);
  }

  // Contours
  for (const ct of ANATOMICAL_CONTOURS) {
    ctx.strokeStyle = ct.color;
    ctx.lineWidth = ct.lineWidth;
    ctx.beginPath();
    for (let k = 0; k < ct.idx.length; k++) {
      const pt = lm[ct.idx[k]];
      if (!pt) continue;
      const px = rect.ox + pt.x * rect.rw;
      const py = rect.oy + pt.y * rect.rh;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Iris rings (468 & 473)
  if (lm[468] && lm[473]) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    for (const ir of [lm[468], lm[473]]) {
      ctx.beginPath();
      ctx.arc(rect.ox + ir.x * rect.rw, rect.oy + ir.y * rect.rh, 3.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function createCameraSignalState(gracePeriodSec = 18): CameraSignalState {
  return {
    blinkState: false,
    blinkTimes: [],
    offscreenFrames: 0,
    furrowFrames: 0,
    cooldownUntilMs: 0,
    gracePeriodSec,
    postureNotified: false,
  };
}

export function evaluateLiveCameraSignals(
  camState: CameraSignalState,
  blendshapes: Record<string, number>,
  transformMatrix: Float32Array | number[] | null | undefined,
  nowMs: number,
  landmarks: NormalizedLandmark[] | null | undefined
): CameraSignalOutput {
  const blinkAvg = ((blendshapes['eyeBlinkLeft'] || 0) + (blendshapes['eyeBlinkRight'] || 0)) / 2;
  if (blinkAvg > 0.48 && !camState.blinkState) {
    camState.blinkState = true;
    camState.blinkTimes.push(nowMs);
  } else if (blinkAvg < 0.25) {
    camState.blinkState = false;
  }
  camState.blinkTimes = camState.blinkTimes.filter((t) => nowMs - t <= 60_000);

  const gazeOff = Math.max(
    blendshapes['eyeLookOutLeft'] || 0,
    blendshapes['eyeLookOutRight'] || 0,
    blendshapes['eyeLookUpLeft'] || 0,
    blendshapes['eyeLookDownLeft'] || 0
  );
  const focusPct = Math.max(0, Math.min(100, Math.round((1 - gazeOff) * 100)));
  const furrowPct = Math.min(
    100,
    Math.round(((blendshapes['browDownLeft'] || 0) + (blendshapes['browDownRight'] || 0)) * 90)
  );

  let pitchDeg = 0;
  if (transformMatrix && transformMatrix.length >= 12) {
    pitchDeg = Math.round((Math.atan2(transformMatrix[9], transformMatrix[10]) * 180) / Math.PI);
  }

  const irisY = computeNormalizedIrisY(landmarks);
  let intervention: CameraSignalOutput['intervention'] = 'none';

  if (nowMs >= camState.cooldownUntilMs) {
    if (focusPct < 45) camState.offscreenFrames += 1;
    else camState.offscreenFrames = Math.max(0, camState.offscreenFrames - 1);

    if (furrowPct > 62) camState.furrowFrames += 1;
    else camState.furrowFrames = Math.max(0, camState.furrowFrames - 1);

    if (camState.offscreenFrames > camState.gracePeriodSec * 8) {
      camState.offscreenFrames = 0;
      camState.cooldownUntilMs = nowMs + 180_000;
      intervention = 'mind_wander';
    } else if (camState.furrowFrames > camState.gracePeriodSec * 10) {
      camState.furrowFrames = 0;
      camState.cooldownUntilMs = nowMs + 180_000;
      intervention = 'overload';
    } else if (Math.abs(pitchDeg) > 28 && !camState.postureNotified) {
      camState.postureNotified = true;
      intervention = 'posture';
    }
  }

  return {
    blinkRatePerMin: camState.blinkTimes.length,
    isBlinking: blinkAvg > 0.45,
    focusPct,
    furrowPct,
    pitchDeg,
    irisY,
    intervention,
  };
}

/**
 * Stops all webcam tracks immediately so the browser camera LED turns off instantly.
 */
export function stopMediaStreamSafely(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => track.stop());
  } catch {
    // Ignore already-stopped tracks
  }
}
