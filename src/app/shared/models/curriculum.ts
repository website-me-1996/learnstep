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

export interface StepQuizItem {
  id: string;
  questionAr: string;
  options: readonly string[];
  correctIndex: number;
  explanationAr: string;
}

export interface CourseStep {
  stepNumber?: number;
  contentMarkdown?: string;
  visualDiagramMermaid?: string | null;
  quiz?: readonly StepQuizItem[];
  type?: string;
  code?: string;
  starterCode?: string;
  solution?: string;
  stdin?: string;
  challenge?: Record<string,unknown> & { output?:string };
  question?: string;
  options?: string[];
  correct?: number;
  explanation?: string;
  id: string;
  title: string;
  objective: string;
  instruction: string;
  benefit?: string;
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
  file?: string;
  expected?: string;
  command?: string;
  revision?: number;
  bugRepair?: BugRepair;
  detailCount?: number;
  id: string;
  legacyId?: string;
  title: string;
  skill?: string;
  module?: string;
  phase?: string;
  duration?: string;
  chapter?: { id: string; titleAr: string; titleEn: string };
  concept?: string;
  summary?: string;
  whyUse?: string;
  code?: string;
  steps: readonly CourseStep[];
}

export interface CourseDocument extends CourseSummary {
  starterFiles?: Record<string,string>;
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

function parseStepQuiz(value: unknown): readonly StepQuizItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: StepQuizItem[] = [];
  for (const raw of value) {
    if (!isRecord(raw) ||
        !requiredText(raw["id"]) ||
        !requiredText(raw["questionAr"]) ||
        !Array.isArray(raw["options"]) ||
        raw["options"].length < 2 ||
        !raw["options"].every(requiredText) ||
        typeof raw["correctIndex"] !== "number" ||
        !Number.isInteger(raw["correctIndex"]) ||
        raw["correctIndex"] < 0 ||
        raw["correctIndex"] >= raw["options"].length ||
        !requiredText(raw["explanationAr"])) {
      return undefined;
    }
    items.push({
      id: raw["id"],
      questionAr: raw["questionAr"],
      options: raw["options"],
      correctIndex: raw["correctIndex"],
      explanationAr: raw["explanationAr"]
    });
  }
  return items.length ? items : undefined;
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
    stepNumber: typeof value["stepNumber"] === "number" && Number.isInteger(value["stepNumber"]) ? value["stepNumber"] : undefined,
    contentMarkdown: typeof value["contentMarkdown"] === "string" ? value["contentMarkdown"] : undefined,
    visualDiagramMermaid: typeof value["visualDiagramMermaid"] === "string" ? value["visualDiagramMermaid"] : value["visualDiagramMermaid"] === null ? null : undefined,
    quiz: parseStepQuiz(value["quiz"]),
    type: typeof value["type"]==="string" ? value["type"] : undefined,
    code: typeof value["code"]==="string" ? value["code"] : undefined,
    starterCode: typeof value["starterCode"]==="string" ? value["starterCode"] : undefined,
    solution: typeof value["solution"]==="string" ? value["solution"] : undefined,
    stdin: typeof value["stdin"]==="string" ? value["stdin"] : undefined,
    challenge: isRecord(value["challenge"]) ? value["challenge"] : undefined,
    question: typeof value["question"]==="string" ? value["question"] : undefined,
    options: Array.isArray(value["options"]) && value["options"].every(requiredText) ? value["options"] : undefined,
    correct: typeof value["correctOptionIndex"]==="number" ? value["correctOptionIndex"] :
      typeof value["correct"]==="number" ? value["correct"] : undefined,
    explanation: typeof value["explanation"]==="string" ? value["explanation"] : undefined,
    title: value["title"],
    objective: value["objective"],
    instruction: value["instruction"],
    benefit: typeof value["benefit"] === "string" ? value["benefit"] : undefined,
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
      file: typeof item["file"]==="string" ? item["file"] : undefined,
      expected: typeof item["expected"]==="string" ? item["expected"] : undefined,
      command: typeof item["command"]==="string" ? item["command"] : undefined,
      revision: typeof item["revision"]==="number" ? item["revision"] : undefined,
      bugRepair: parseRepair(item["bugRepair"]),
      detailCount: Array.isArray(item["breakdown"]) ? item["breakdown"].length : 0,
      legacyId: optionalText(item["legacyId"], "lesson.legacyId"),
      title: item["title"],
      skill: optionalText(item["skill"], "lesson.skill"),
      module: typeof item["module"] === "string" ? item["module"] : undefined,
      phase: typeof item["phase"] === "string" ? item["phase"] : undefined,
      duration: typeof item["duration"] === "string" ? item["duration"] : undefined,
      chapter: isRecord(item["chapter"]) && requiredText(item["chapter"]["id"]) &&
        requiredText(item["chapter"]["titleAr"]) && requiredText(item["chapter"]["titleEn"])
        ? { id: item["chapter"]["id"], titleAr: item["chapter"]["titleAr"], titleEn: item["chapter"]["titleEn"] }
        : undefined,
      concept: optionalText(item["concept"], "lesson.concept"),
      summary: optionalText(item["summary"], "lesson.summary"),
      whyUse: optionalText(item["whyUse"], "lesson.whyUse"),
      code: optionalText(item["code"], "lesson.code"),
      steps: item["steps"].map(parseStep)
    };
  });

  return {
    starterFiles: expectedTrack==="angular" && isRecord(value["starterFiles"]) &&
      Object.values(value["starterFiles"]).every(x=>typeof x==="string") ?
      value["starterFiles"] as Record<string,string> : undefined,
    track: expectedTrack,
    title: value["title"],
    description: value["description"],
    totalLessons,
    lessons
  };
}
