/**
 * Calm Multisensory Feedback Engine (Web Audio API + Haptic Vibration)
 * Zero external audio assets required; respects user's sensoryEnabled preference.
 */

let sharedAudioCtx: AudioContext | null = null;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedAudioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
  } catch {
    return null;
  }
  return sharedAudioCtx;
}

export function vibrateSafe(pattern: number | number[], enabled = true): void {
  if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore on unsupported devices
  }
}

/**
 * Warm rising major-9th chime (C5 -> E5 -> G5 [-> C6 -> D6 on Silent Increment +1 promotion]).
 */
export function playHarmonicRewardChime(isPromotion = false, enabled = true): void {
  if (!enabled) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const notes = isPromotion
    ? [523.25, 659.25, 783.99, 1046.5, 1174.66]
    : [523.25, 659.25, 783.99];
  const now = ctx.currentTime;

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.085);
    gain.gain.setValueAtTime(0.0001, now + i * 0.085);
    gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.085 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.085);
    osc.stop(now + i * 0.085 + 0.6);
  });

  vibrateSafe(isPromotion ? [30, 40, 50] : 25, enabled);
}

/**
 * Ultra-soft single low sine tone (220Hz) for calm peripheral nudge (non-alarming).
 */
export function playCalmNudgeTone(enabled = true): void {
  if (!enabled) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.035, now + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.8);

  vibrateSafe([18, 50, 18], enabled);
}

/**
 * Gentle two-note amber cue (392Hz -> 523.25Hz) when Smart Syntax Sentinel unlocks Ghost-Text & 3x Drill.
 */
export function playSentinelSensoryCue(enabled = true): void {
  if (!enabled) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [392.0, 523.25].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.11);
    gain.gain.setValueAtTime(0.0001, now + i * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.05, now + i * 0.11 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.11);
    osc.stop(now + i * 0.11 + 0.45);
  });

  vibrateSafe([22, 40, 22], enabled);
}
