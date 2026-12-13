export const COURSE_TRACKS = ["html", "css", "js", "database", "angular", "csharp"] as const;

export type CourseTrack = typeof COURSE_TRACKS[number];

export interface CourseSummary {
  track: CourseTrack;
  title: string;
  description: string;
  totalLessons: number;
}

export interface CourseCatalogEntry extends CourseSummary {
  titleEn: string;
  descriptionEn: string;
}

export interface CourseStep {
  id: string;
  title: string;
  objective: string;
  instruction: string;
  task?: string;
  from?: string;
  to?: string;
  hints?: readonly string[];
}

export interface BugRepair {
  question: string;
  options: string[];
  correctOptionIndex: number;
  brokenCode: string;
  fixedCode: string;
  explanation: string;
}

export interface CourseLesson {
  bugRepair?: BugRepair;
  detailCount?: number;
  id: string;
  legacyId?: string;
  title: string;
  skill?: string;
  concept?: string;
  summary?: string;
  whyUse?: string;
  code?: string;
  steps: readonly CourseStep[];
}

export interface CourseDocument extends CourseSummary {
  lessons: readonly CourseLesson[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requiredText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function optionalText(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new Error(`Invalid curriculum field: ${field}.`);
  return value;
}

export function isCourseTrack(value: unknown): value is CourseTrack {
  return typeof value === "string" && COURSE_TRACKS.some(track => track === value);
}

export function parseCourseCatalog(value: unknown): readonly CourseCatalogEntry[] {
  if (!isRecord(value) || value["version"] !== 1 || !Array.isArray(value["tracks"])) {
    throw new Error("Invalid course catalog.");
  }

  const parsed = value["tracks"].map((item: unknown): CourseCatalogEntry => {
    if (!isRecord(item) || !isCourseTrack(item["track"]) ||
        !requiredText(item["title"]) || !requiredText(item["description"]) ||
        !requiredText(item["titleEn"]) || !requiredText(item["descriptionEn"]) ||
        !positiveInteger(item["totalLessons"])) {
      throw new Error("Invalid course catalog entry.");
    }
    return {
      track: item["track"],
      title: item["title"],
      description: item["description"],
      titleEn: item["titleEn"],
      descriptionEn: item["descriptionEn"],
      totalLessons: item["totalLessons"]
    };
  });

  const byTrack = new Map<CourseTrack, CourseCatalogEntry>();
  for (const course of parsed) {
    if (byTrack.has(course.track)) throw new Error("Duplicate course track in catalog.");
    byTrack.set(course.track, course);
  }
  if (byTrack.size !== COURSE_TRACKS.length) throw new Error("Course catalog is incomplete.");
  return COURSE_TRACKS.map(track => {
    const course = byTrack.get(track);
    if (!course) throw new Error("Course catalog is incomplete.");
    return course;
  });
}

function parseStep(value: unknown): CourseStep {
  if (!isRecord(value) ||
      !requiredText(value["id"]) ||
      !requiredText(value["title"]) ||
      !requiredText(value["objective"]) ||
      !requiredText(value["instruction"])) {
    throw new Error("Invalid lesson step.");
  }
  return {
    id: value["id"],
    title: value["title"],
    objective: value["objective"],
    instruction: value["instruction"],
    from: typeof value["from"] === "string" ? value["from"] : undefined,
    to: typeof value["to"] === "string" ? value["to"] : undefined,
    hints: Array.isArray(value["hints"]) ? value["hints"].filter(requiredText) : [],
    task: optionalText(value["task"], "step.task")
  };
}

function parseRepair(value: unknown): BugRepair | undefined {
  if (!isRecord(value)) return undefined;
  const { question, options, correctOptionIndex, brokenCode, fixedCode, explanation } = value;
  if (!requiredText(question) || !Array.isArray(options) || !options.every(requiredText) ||
      typeof correctOptionIndex !== "number" || !Number.isInteger(correctOptionIndex) ||
      !options[correctOptionIndex] || !requiredText(brokenCode) || !requiredText(fixedCode) ||
      brokenCode === fixedCode || typeof explanation !== "string") return undefined;
  return { question, options, correctOptionIndex, brokenCode, fixedCode, explanation };
}

export function parseCourseDocument(value: unknown, expectedTrack: CourseTrack): CourseDocument {
  if (!isRecord(value) || value["track"] !== expectedTrack ||
      !requiredText(value["title"]) || !requiredText(value["description"])) {
    throw new Error("Invalid course data.");
  }
  const totalLessons = value["totalLessons"];
  const sourceLessons = value["lessons"];
  if (!positiveInteger(totalLessons) || !Array.isArray(sourceLessons) || totalLessons !== sourceLessons.length) {
    throw new Error("Invalid course data.");
  }

  const lessonIds = new Set<string>();
  const lessons = sourceLessons.map((item: unknown): CourseLesson => {
    if (!isRecord(item) ||
        !requiredText(item["id"]) ||
        !requiredText(item["title"]) ||
        !Array.isArray(item["steps"])) {
      throw new Error("Invalid lesson data.");
    }
    const id = item["id"];
    if (lessonIds.has(id)) throw new Error("Duplicate lesson ID in course.");
    lessonIds.add(id);
    return {
      id,
      bugRepair: parseRepair(item["bugRepair"]),
      detailCount: Array.isArray(item["breakdown"]) ? item["breakdown"].length : 0,
      legacyId: optionalText(item["legacyId"], "lesson.legacyId"),
      title: item["title"],
      skill: optionalText(item["skill"], "lesson.skill"),
      concept: optionalText(item["concept"], "lesson.concept"),
      summary: optionalText(item["summary"], "lesson.summary"),
      whyUse: optionalText(item["whyUse"], "lesson.whyUse"),
      code: optionalText(item["code"], "lesson.code"),
      steps: item["steps"].map(parseStep)
    };
  });

  return {
    track: expectedTrack,
    title: value["title"],
    description: value["description"],
    totalLessons,
    lessons
  };
}
