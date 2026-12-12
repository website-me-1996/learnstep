export interface LearnerCsharpStepReference {
  id: string;
  stdin?: string;
}

export interface LearnerCsharpLessonReference {
  id: string;
  revision: number;
  steps: readonly LearnerCsharpStepReference[];
}

export interface LearnerCsharpArtifact {
  code: string;
  output: string;
}

export interface LearnerCsharpLessonProgress {
  revision: number;
  step: number;
  furthest: number;
  drafts: Readonly<Record<string, string>>;
  verified: Readonly<Record<string, true>>;
  completed: boolean;
  artifact: LearnerCsharpArtifact | null;
  stdin: string;
  stdinDrafts?: Readonly<Record<string, string>>;
}

export interface LearnerCsharpProgressRecord {
  version: 1;
  activeLessonId: string;
  lessons: Readonly<Record<string, LearnerCsharpLessonProgress>>;
}

export interface LearnerCsharpProgressReadModel {
  raw: Readonly<Record<string, unknown>>;
  progress: LearnerCsharpProgressRecord;
}

export type LearnerCsharpProgressParseResult =
  | { ok: true; value: LearnerCsharpProgressReadModel }
  | { ok: false; error: "invalid-curriculum" | "invalid-record" | "unsupported-version" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validLessons(value: readonly LearnerCsharpLessonReference[]): boolean {
  return value.length > 0 && value.every(lesson =>
    typeof lesson.id === "string" && lesson.id.length > 0 &&
    Number.isSafeInteger(lesson.revision) && Array.isArray(lesson.steps) &&
    lesson.steps.every(step =>
      typeof step.id === "string" && step.id.length > 0 &&
      (step.stdin === undefined || typeof step.stdin === "string")
    )
  );
}

function boundedIndex(value: unknown, maximum: number): number {
  return typeof value === "number" && Number.isInteger(value)
    ? Math.max(0, Math.min(maximum, value))
    : 0;
}

export function parseLearnerCsharpProgress(
  value: unknown,
  lessons: readonly LearnerCsharpLessonReference[]
): LearnerCsharpProgressParseResult {
  if (!validLessons(lessons)) return { ok: false, error: "invalid-curriculum" };
  if (!isRecord(value)) return { ok: false, error: "invalid-record" };
  if (value["version"] !== 1) return { ok: false, error: "unsupported-version" };

  const savedLessons = value["lessons"];
  if (!isRecord(savedLessons)) return { ok: false, error: "invalid-record" };
  const lessonIds = new Set(lessons.map(lesson => lesson.id));
  const activeLessonId = typeof value["activeLessonId"] === "string" && lessonIds.has(value["activeLessonId"])
    ? value["activeLessonId"]
    : lessons[0].id;
  const parsedLessons: Record<string, LearnerCsharpLessonProgress> = {};

  for (const lesson of lessons) {
    const saved = savedLessons[lesson.id];
    if (!isRecord(saved)) continue;

    const revisionMatches = saved["revision"] === lesson.revision;
    const maximumStep = Math.max(0, lesson.steps.length - 1);
    const furthest = revisionMatches ? boundedIndex(saved["furthest"], maximumStep) : 0;
    const step = revisionMatches ? boundedIndex(saved["step"], furthest) : 0;
    const drafts: Record<string, string> = {};
    const verified: Record<string, true> = {};
    const stdinDrafts: Record<string, string> = {};
    const savedDrafts = isRecord(saved["drafts"]) ? saved["drafts"] : {};
    const savedVerified = isRecord(saved["verified"]) ? saved["verified"] : {};
    const savedStdinDrafts = isRecord(saved["stdinDrafts"]) ? saved["stdinDrafts"] : {};

    for (const lessonStep of lesson.steps) {
      const draft = savedDrafts[lessonStep.id];
      if (typeof draft === "string" && draft.length <= 16_000) drafts[lessonStep.id] = draft;
      if (revisionMatches && savedVerified[lessonStep.id] === true) verified[lessonStep.id] = true;
      const stdinDraft = savedStdinDrafts[lessonStep.id];
      if (lessonStep.stdin !== undefined && typeof stdinDraft === "string" && stdinDraft.length <= 16_000) {
        stdinDrafts[lessonStep.id] = stdinDraft;
      }
    }

    const completed = revisionMatches && saved["completed"] === true;
    const savedArtifact = saved["artifact"];
    const artifact = completed && isRecord(savedArtifact) &&
      typeof savedArtifact["code"] === "string" && savedArtifact["code"].length <= 16_000
      ? {
          code: savedArtifact["code"],
          output: String(savedArtifact["output"] || "").slice(0, 16_000)
        }
      : null;

    parsedLessons[lesson.id] = {
      revision: lesson.revision,
      step,
      furthest,
      drafts,
      verified,
      completed,
      artifact,
      stdin: typeof saved["stdin"] === "string" ? saved["stdin"].slice(0, 16_000) : "",
      ...(Object.keys(stdinDrafts).length ? { stdinDrafts } : {})
    };
  }

  return {
    ok: true,
    value: {
      raw: value,
      progress: { version: 1, activeLessonId, lessons: parsedLessons }
    }
  };
}
