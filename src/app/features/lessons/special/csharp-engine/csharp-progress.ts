export const STORAGE_VERSION = 1;

export interface CsharpLessonProgressRecord {
  revision: number;
  step: number;
  furthest: number;
  drafts: Record<string, string>;
  verified: Record<string, boolean>;
  completed: boolean;
  artifact: { code: string; output: string } | null;
  stdin: string;
  stdinDrafts?: Record<string, string>;
}

export interface CsharpProgressState {
  version: number;
  activeLessonId: string;
  lessons: Record<string, CsharpLessonProgressRecord>;
}

export interface CsharpProgressLessonDef {
  id: string;
  revision: number;
  steps: readonly { id: string; stdin?: string }[];
}

export function storageKey(learnerId = "default"): string {
  return "steplearn-csharp-v1:" + (/^(default|learner-[a-z0-9-]{1,60})$/.test(learnerId) ? learnerId : "default");
}

export function freshProgress(lessons: readonly CsharpProgressLessonDef[]): CsharpProgressState {
  return { version: STORAGE_VERSION, activeLessonId: lessons[0].id, lessons: {} };
}

export function loadProgress(
  storage: Pick<Storage, "getItem">,
  learnerId: string,
  lessons: readonly CsharpProgressLessonDef[]
): CsharpProgressState {
  const state = freshProgress(lessons);
  try {
    const raw = storage.getItem(storageKey(learnerId));
    const data = JSON.parse(raw || "null") as Record<string, unknown> | null;
    if (!data || data["version"] !== STORAGE_VERSION) return state;
    if (typeof data["activeLessonId"] === "string" && lessons.some(l => l.id === data["activeLessonId"])) {
      state.activeLessonId = data["activeLessonId"];
    }
    const savedLessons = data["lessons"] as Record<string, Record<string, unknown>> | undefined;
    for (const lesson of lessons) {
      const saved = savedLessons?.[lesson.id];
      if (!saved || typeof saved !== "object") continue;
      const revisionMatches = saved["revision"] === lesson.revision;
      const record: CsharpLessonProgressRecord = {
        revision: lesson.revision,
        step: 0,
        furthest: 0,
        drafts: {},
        verified: {},
        completed: revisionMatches && saved["completed"] === true,
        artifact: null,
        stdin: typeof saved["stdin"] === "string" ? saved["stdin"].slice(0, 16000) : ""
      };
      if (revisionMatches) {
        const furthest = saved["furthest"];
        const step = saved["step"];
        record.furthest = typeof furthest === "number" && Number.isInteger(furthest)
          ? Math.max(0, Math.min(lesson.steps.length - 1, furthest))
          : 0;
        record.step = typeof step === "number" && Number.isInteger(step)
          ? Math.max(0, Math.min(record.furthest, step))
          : 0;
      }
      const drafts = saved["drafts"] as Record<string, unknown> | undefined;
      const verified = saved["verified"] as Record<string, unknown> | undefined;
      const stdinDrafts = saved["stdinDrafts"] as Record<string, unknown> | undefined;
      for (const step of lesson.steps) {
        const draft = drafts?.[step.id];
        if (typeof draft === "string" && draft.length <= 16000) record.drafts[step.id] = draft;
        if (revisionMatches && verified?.[step.id] === true) record.verified[step.id] = true;
        const input = stdinDrafts?.[step.id];
        if (step.stdin !== undefined && typeof input === "string" && input.length <= 16000) {
          record.stdinDrafts ??= {};
          record.stdinDrafts[step.id] = input;
        }
      }
      const artifact = saved["artifact"] as Record<string, unknown> | null | undefined;
      if (record.completed && typeof artifact?.["code"] === "string" && artifact["code"].length <= 16000) {
        record.artifact = {
          code: artifact["code"],
          output: String(artifact["output"] || "").slice(0, 16000)
        };
      }
      state.lessons[lesson.id] = record;
    }
  } catch {
    /* Broken/disabled storage must not prevent learning. */
  }
  return state;
}

export function lessonRecord(
  state: CsharpProgressState,
  lesson: CsharpProgressLessonDef
): CsharpLessonProgressRecord {
  if (!state.lessons[lesson.id]) {
    state.lessons[lesson.id] = {
      revision: lesson.revision,
      step: 0,
      furthest: 0,
      drafts: {},
      verified: {},
      completed: false,
      artifact: null,
      stdin: ""
    };
  }
  return state.lessons[lesson.id];
}

export function saveProgress(
  storage: Pick<Storage, "setItem">,
  learnerId: string,
  state: CsharpProgressState
): boolean {
  try {
    storage.setItem(storageKey(learnerId), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
