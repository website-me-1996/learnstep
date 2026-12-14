import {canonicalStar, distinctStars} from "./reward-identity.js";
import { sitePreferences, uiNumber, uiText } from "./site-preferences.js";

const storagePrefix = "learnstep-stars-v1:";
const tracks = new Set(["html", "css", "js", "database", "csharp", "angular"]);
const maxStars = 16_000;
let audio;
let lastCorrect = -Infinity;
let toastTimeout;

function activeId() { return window.LearnerProfiles?.active().id || "default"; }
function rewardKey(context, kind) {
  if (!tracks.has(context?.track) || ![context.lessonId, context.stepId].every(id => typeof id === "string" && id.length && id.length <= 180)) return null;
  return canonicalStar(JSON.stringify([kind, context.track, context.lessonId, context.stepId]));
}

export function createStarLedger(storage) {
  const inMemory = new Map();
  function load(profile) {
    const key = storagePrefix + profile;
    const found = new Set(inMemory.get(key) || []);
    try {
      const saved = JSON.parse(storage?.getItem(key) || "[]");
      if (Array.isArray(saved)) {
        for (const item of distinctStars(saved).slice(0, maxStars)) found.add(item);
      }
    } catch {}
    return found;
  }
  return {
    count: profile => load(profile).size,
    award(profile, context, kind) {
      if (kind !== "attempt" && kind !== "prediction") return false;
      const item = rewardKey(context, kind);
      if (!item) return false;
      const items = load(profile);
      if (items.has(item) || items.size >= maxStars) return false;
      items.add(item);
      const key = storagePrefix + profile;
      inMemory.set(key, items);
      try {
        const prior = JSON.parse(storage?.getItem(key) || "[]");
        if (Array.isArray(prior)) storage?.setItem(key, JSON.stringify([...new Set([...prior,...items])]));
      } catch {}
      return true;
    }
  };
}

let storage;
try { storage = globalThis.localStorage; } catch {}
const ledger = createStarLedger(storage);

function readyAudio() {
  if (!sitePreferences.get().sound) return null;
  if (!audio || audio.state === "closed") {
    const Audio = window.AudioContext || window.webkitAudioContext;
    try { audio = Audio && new Audio(); } catch { return null; }
  }
  return audio;
}

export async function playSuccessSound() {
  const ctx = readyAudio();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") await ctx.resume();
    if (ctx.state !== "running" || !sitePreferences.get().sound) return false;
    const start = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const note = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = start + .074 * index;
      note.type = "sine";
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(.048 - .009 * index, at + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .23);
      note.connect(gain).connect(ctx.destination);
      note.start(at);
      note.stop(at + .24);
      note.onended = () => { note.disconnect(); gain.disconnect(); };
    });
    return true;
  } catch { return false; }
}

export function getEarnedStars() { return ledger.count(activeId()); }

let previousCount;
export function renderStars() {
  const count = getEarnedStars();
  const formatted = uiNumber(count);
  for (const element of document.querySelectorAll("[data-star-count]")) element.textContent = formatted;
  if (count !== previousCount) {
    previousCount = count;
    window.dispatchEvent(new CustomEvent("steplearn:stars-changed", { detail: { count } }));
  }
}

export function celebrateCorrect(context, kind) {
  const earned = ledger.award(activeId(), context, kind);
  // A repeat can still be correct, but each checked activity earns one star.
  lastCorrect = performance.now();
  void playSuccessSound();
  if (!earned) return;
  renderStars();
  const toast = document.getElementById("rewardToast");
  const copy = document.getElementById("rewardToastCopy");
  if (!toast || !copy) return;
  toast.classList.add("is-visible");
  copy.textContent = uiText("إجابة صحيحة · نجمة جديدة", "Correct answer · Star earned");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { toast.classList.remove("is-visible"); copy.textContent = ""; }, 2800);
}

export function installRewards() {
  renderStars();
  window.addEventListener("storage", event => { if (event.key?.startsWith(storagePrefix)) renderStars(); });
  window.addEventListener("steplearn:viewchange", renderStars);
  // A runtime check can finish after the initial user gesture (e.g. .NET).
  // Resume audio during a validated action so the final callback can play it.
  function unlock(event) {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    if (!event.target.closest?.("#run, #csharpRun, #angularRun, #practiceRun, [data-flow-answer], .cs-quiz button, #angularStepActions button, .predict-option-btn")) return;
    const ctx = readyAudio();
    if (ctx?.state === "suspended") void ctx.resume().catch(() => {});
  }
  document.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  document.addEventListener("keydown", unlock, { capture: true });
  window.LearnStepRewards = { recentlyCorrect: () => performance.now() - lastCorrect < 1000 };
}
