/**
 * Model 5: Anti-Noise Ocular Reading-Zone Regression Model
 * Distinguishes genuine Editor -> Question re-reads from random micro-glances or blinks.
 * Pipeline:
 *   1. Eye-socket-normalized Iris Y (distance-invariant using landmarks 468/473 & eyelids 159/145, 386/374)
 *   2. 2-Point Calibration (Question Top vs. Editor Bottom)
 *   3. Blink Masking (±250ms around any blink)
 *   4. Head-Pitch Compensation (0.006 * pitchDelta)
 *   5. 20% Hysteresis Dead-Band (40%..60% span)
 *   6. Dwell-Time Gate (>= 600ms sustained fixation)
 *   7. 2.5s Refractory Cooldown between verified regressions
 */

import {
  NormalizedLandmark,
  OcularSample,
  OcularStepResult,
  OcularZone,
  OcularZoneTrackerState,
} from './types';

export const OCULAR_BLINK_MASK_MS = 250;
export const OCULAR_DWELL_GATE_MS = 600;
export const OCULAR_REFRACTORY_MS = 2500;
export const OCULAR_PITCH_COEFF = 0.006;

export function createOcularZoneTracker(): OcularZoneTrackerState {
  return {
    calTopY: null,
    calBottomY: null,
    calTopPitch: 0,
    calBottomPitch: 0,
    currentZone: 'uncalibrated',
    lastStableZone: null,
    candidateZone: null,
    candidateSinceMs: 0,
    lastBlinkMs: -1000,
    lastRegressionMs: -5000,
    verifiedReReads: 0,
    ignoredMicroGlances: 0,
    dwellMs: 0,
  };
}

export function calibrateQuestionZone(
  tracker: OcularZoneTrackerState,
  irisY: number,
  headPitch: number
): void {
  tracker.calTopY = irisY;
  tracker.calTopPitch = headPitch;
}

export function calibrateEditorZone(
  tracker: OcularZoneTrackerState,
  irisY: number,
  headPitch: number
): void {
  tracker.calBottomY = irisY;
  tracker.calBottomPitch = headPitch;
}

export function computeNormalizedIrisY(lm: NormalizedLandmark[] | null | undefined): number | null {
  if (!lm || !lm[468] || !lm[159] || !lm[145] || !lm[473] || !lm[386] || !lm[374]) {
    return null;
  }
  const lH = Math.max(lm[145].y - lm[159].y, 0.004);
  const rH = Math.max(lm[374].y - lm[386].y, 0.004);
  const lRatio = (lm[468].y - lm[159].y) / lH;
  const rRatio = (lm[473].y - lm[386].y) / rH;
  return (lRatio + rRatio) / 2;
}

export function stepOcularZoneTracker(
  tracker: OcularZoneTrackerState,
  sample: OcularSample
): OcularStepResult {
  if (tracker.calTopY === null || tracker.calBottomY === null) {
    tracker.currentZone = 'uncalibrated';
    tracker.dwellMs = 0;
    return { event: 'uncalibrated', zone: 'uncalibrated', dwellMs: 0 };
  }

  // Filter 1: Blink Masking (±250ms)
  if (sample.isBlinking) {
    tracker.lastBlinkMs = sample.nowMs;
    return { event: 'blink_masked', zone: tracker.currentZone, dwellMs: tracker.dwellMs };
  }
  if (sample.nowMs - tracker.lastBlinkMs < OCULAR_BLINK_MASK_MS) {
    return { event: 'blink_masked', zone: tracker.currentZone, dwellMs: tracker.dwellMs };
  }
  if (sample.irisY === null || !Number.isFinite(sample.irisY)) {
    return { event: 'no_iris', zone: tracker.currentZone, dwellMs: 0 };
  }

  // Filter 2: Head-Pitch Compensation
  const midPitch = (tracker.calTopPitch + tracker.calBottomPitch) / 2;
  const pitchCompY = sample.irisY - (sample.headPitch - midPitch) * OCULAR_PITCH_COEFF;

  // 20% Hysteresis Dead-Band between Question (top) and Editor (bottom)
  const span = Math.max(Math.abs(tracker.calBottomY - tracker.calTopY), 0.04);
  const minY = Math.min(tracker.calTopY, tracker.calBottomY);
  const topThresh = minY + span * 0.4;
  const botThresh = minY + span * 0.6;

  let rawZone: OcularZone = 'transition';
  if (pitchCompY <= topThresh) rawZone = 'question';
  else if (pitchCompY >= botThresh) rawZone = 'editor';

  // Filter 3: Dwell-Time Gate (>= 600ms)
  if (rawZone !== tracker.candidateZone) {
    if (tracker.candidateZone === 'question' && tracker.dwellMs >= 80 && tracker.dwellMs < OCULAR_DWELL_GATE_MS) {
      tracker.ignoredMicroGlances += 1;
    }
    tracker.candidateZone = rawZone;
    tracker.candidateSinceMs = sample.nowMs;
    tracker.dwellMs = 0;
    return { event: 'transition', zone: tracker.currentZone, dwellMs: 0 };
  }

  tracker.dwellMs = Math.round(sample.nowMs - tracker.candidateSinceMs);
  if (rawZone !== 'transition' && tracker.dwellMs >= OCULAR_DWELL_GATE_MS) {
    const prevStable = tracker.lastStableZone;
    tracker.currentZone = rawZone;
    // Filter 4: Genuine Editor -> Question regression with 2.5s Refractory Cooldown
    if (
      prevStable === 'editor' &&
      rawZone === 'question' &&
      sample.nowMs - tracker.lastRegressionMs >= OCULAR_REFRACTORY_MS
    ) {
      tracker.lastRegressionMs = sample.nowMs;
      tracker.verifiedReReads += 1;
      tracker.lastStableZone = rawZone;
      return { event: 'verified_reread', zone: rawZone, dwellMs: tracker.dwellMs };
    }
    tracker.lastStableZone = rawZone;
  }

  return { event: 'stable', zone: tracker.currentZone, dwellMs: tracker.dwellMs };
}
