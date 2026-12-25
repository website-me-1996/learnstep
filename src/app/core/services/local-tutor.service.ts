import { DestroyRef, Injectable, computed, inject, signal } from "@angular/core";
import { WeeklyCoachingSummary } from "../../shared/models/learner-progress";
import { chooseTrustedWorkout } from "../tutor/hybrid-tutor-policy";
import { LEARNER_STORAGE } from "./learner-storage.service";
import {
  diagnoseCodeAttempt,
  type CoachingStyle,
  type DiagnosticAttemptInput,
  type NativeCodeDiagnosis
} from "./native-code-diagnostics";
import {
  LearnerModelService,
  type LearnerCoachProfile,
  type StyleMode
} from "./learner-model.service";
import { identify } from "../../features/adaptive/adaptive";

const PREFS_KEY = "learnstep-native-tutor-v1";
const VALID_MODES: readonly StyleMode[] = ["auto", "visual", "steps", "example"];

export interface NativeTutorStatus {
  engine: "learnstep-native";
  nameAr: string;
  nameEn: string;
  enabled: boolean;
  state: "ready" | "off";
  styleMode: StyleMode;
  megabytes: 0;
}

interface StoredTutorPrefs {
  enabled: boolean;
  styleMode: StyleMode;
}

interface PendingHintTracker {
  profileId: string;
  track: string;
  attemptKey: string;
  skill: string | null;
  style: CoachingStyle;
  at: number;
}

function readStoredPrefs(storage: Storage | null): StoredTutorPrefs {
  if (!storage) return { enabled: true, styleMode: "auto" };
  try {
    const raw = storage.getItem(PREFS_KEY);
    if (!raw) return { enabled: true, styleMode: "auto" };
    const parsed = JSON.parse(raw) as Partial<StoredTutorPrefs> | null;
    const enabled = typeof parsed?.enabled === "boolean" ? parsed.enabled : true;
    const styleMode: StyleMode =
      typeof parsed?.styleMode === "string" && (VALID_MODES as readonly string[]).includes(parsed.styleMode)
        ? parsed.styleMode
        : "auto";
    return { enabled, styleMode };
  } catch {
    return { enabled: true, styleMode: "auto" };
  }
}

// Keep bounded weekly summary helper for cloud/progress analytics compatibility.
export function weeklyInput(summary: WeeklyCoachingSummary) {
  if (!summary.enough || !summary.focus || summary.plan.length !== 3) return null;
  const { attempts, tasks, firstPass, passedTasks, recovered, unresolved, hints, predictions, correctPredictions, repeatedWeakness } = summary;
  return {
    purpose: "weekly",
    track: summary.focus.track,
    diagnostic: summary.focus.family,
    concept: "Weekly practice",
    stage: 1,
    evidence: { attempts, tasks, firstPass, passedTasks, recovered, unresolved, hints, predictions, correctPredictions, repeatedWeakness },
    options: summary.plan.map(option => option.label)
  };
}

// Only stable curated IDs can influence the default recommendation.
export function trustedWeeklyPlan(summary: WeeklyCoachingSummary) {
  if (!summary.focus) return null;
  const selected = chooseTrustedWorkout({ ...summary, family: summary.focus.family }, summary.plan);
  return selected ? summary.plan[selected.index] : null;
}

@Injectable({ providedIn: "root" })
export class LocalTutorService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly storage = inject(LEARNER_STORAGE) as Storage | null;
  private readonly learnerModel = inject(LearnerModelService);
  private readonly revision = signal(0);
  private readonly prefs = signal<StoredTutorPrefs>(readStoredPrefs(this.storage));
  private pendingHint: PendingHintTracker | null = null;

  readonly unsaved = signal(false);

  readonly status = computed<NativeTutorStatus>(() => {
    const p = this.prefs();
    return {
      engine: "learnstep-native",
      nameAr: "مدرّب Learn Step الذكي",
      nameEn: "Learn Step Coach",
      enabled: p.enabled,
      state: p.enabled ? "ready" : "off",
      styleMode: p.styleMode,
      megabytes: 0
    };
  });

  readonly learnerProfile = computed<LearnerCoachProfile>(() => {
    this.revision();
    return this.learnerModel.profile(this.prefs().styleMode);
  });

  constructor() {
    if (typeof window !== "undefined") {
      const bump = () => this.refreshProfile();
      window.addEventListener("steplearn:progress-saved", bump);
      window.addEventListener("steplearn:progress-imported", bump);
      window.addEventListener("storage", bump);
      this.destroyRef.onDestroy(() => {
        window.removeEventListener("steplearn:progress-saved", bump);
        window.removeEventListener("steplearn:progress-imported", bump);
        window.removeEventListener("storage", bump);
      });
    }
  }

  refreshProfile(): void {
    this.revision.update(n => n + 1);
  }

  toggle(on: boolean): void {
    const next: StoredTutorPrefs = { ...this.prefs(), enabled: on };
    this.prefs.set(next);
    this.persist(next);
  }

  setStyleMode(mode: string): void {
    const safeMode: StyleMode = (VALID_MODES as readonly string[]).includes(mode as StyleMode)
      ? (mode as StyleMode)
      : "auto";
    const next: StoredTutorPrefs = { ...this.prefs(), styleMode: safeMode };
    this.prefs.set(next);
    this.persist(next);
    this.refreshProfile();
  }

  private persist(next: StoredTutorPrefs): void {
    try {
      if (!this.storage) {
        this.unsaved.set(true);
        return;
      }
      this.storage.setItem(PREFS_KEY, JSON.stringify(next));
      // Clear any stale legacy ONNX opt-in flags so old models never try to wake up.
      try {
        this.storage.removeItem("learnstep-local-tutor");
        this.storage.removeItem("learnstep-tutor-profile");
      } catch {}
      this.unsaved.set(false);
    } catch {
      this.unsaved.set(true);
    }
  }

  diagnoseAttempt(attempt: DiagnosticAttemptInput): {
    diagnosis: NativeCodeDiagnosis;
    style: CoachingStyle;
    profile: LearnerCoachProfile;
  } {
    this.revision();
    const profile = this.learnerModel.profile(this.prefs().styleMode, attempt.profile);
    const diagnosis = diagnoseCodeAttempt(attempt);
    const style = profile.activeStyle;
    return { diagnosis, style, profile };
  }

  noteHintShown(profileId: string, track: string, task: string, style: CoachingStyle, attemptKey?: string): void {
    const skill = identify(track, task);
    this.pendingHint = { profileId, track, attemptKey: (attemptKey || task).trim(), skill, style, at: Date.now() };
  }

  noteAttemptResult(profileId: string, track: string, task: string, passed: boolean, attemptKey?: string): void {
    const pending = this.pendingHint;
    if (!pending) return;
    const withinWindow = Date.now() - pending.at <= 30 * 60 * 1000;
    const key = (attemptKey || task).trim();
    if (!withinWindow || pending.profileId !== profileId || pending.track !== track || pending.attemptKey !== key) {
      if (!withinWindow) this.pendingHint = null;
      return;
    }
    const skill = pending.skill ?? identify(track, task);
    this.learnerModel.recordOutcome(profileId, track, skill, pending.style, passed);
    this.pendingHint = null;
    this.refreshProfile();
  }

  benefitIndex(profileId?: string): number {
    if (!this.prefs().enabled) return 0;
    const style = this.learnerModel.profile(this.prefs().styleMode, profileId).activeStyle;
    return style === "steps" ? 1 : style === "example" ? 2 : 0;
  }

  choose(summary: WeeklyCoachingSummary): ReturnType<typeof trustedWeeklyPlan> {
    if (!this.prefs().enabled) return null;
    return trustedWeeklyPlan(summary);
  }
}
