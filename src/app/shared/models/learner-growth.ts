export type LearnerGrowthCourse = "html" | "css" | "js" | "database" | "angular" | "csharp";

export interface LearnerDailyChallengeRecord {
  day: string;
  completed: boolean;
  topic: string;
  result: string;
}

export interface LearnerCuriosityIdea {
  id: string;
  text: string;
  course: LearnerGrowthCourse;
  topicIndex: number;
  starterCode: string;
  createdAt: string;
  tried: boolean;
}

export interface LearnerTinkerSnapshot {
  id: string;
  title: string;
  course: LearnerGrowthCourse;
  code: string;
  note: string;
  createdAt: string;
}

export interface LearnerGrowthProjectPart {
  id: string;
  label: string;
  course: "html" | "css" | "js" | "database" | "";
  objective: string;
  code: string;
  note: string;
}

export interface LearnerProjectPhoto {
  id: string;
  src: string;
  alt: string;
  caption: string;
}

export interface LearnerProjectData {
  todos: readonly string[];
  note: string;
  gallery: readonly LearnerProjectPhoto[];
  pageSection: {
    title: string;
    description: string;
  };
}

export interface LearnerGrowthReadModel {
  raw: Readonly<Record<string, unknown>>;
  daily: LearnerDailyChallengeRecord;
  ideaQueue: readonly LearnerCuriosityIdea[];
  tinkerSnapshots: readonly LearnerTinkerSnapshot[];
  projectParts: readonly LearnerGrowthProjectPart[];
  projectData: LearnerProjectData;
}

export type LearnerGrowthParseResult =
  | { ok: true; value: LearnerGrowthReadModel }
  | { ok: false };

const COURSES = new Set<string>(["html", "css", "js", "database", "angular", "csharp"]);
const PROJECT_COURSES = new Set<string>(["html", "css", "js", "database"]);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_PAGE_SECTION = {
  title: "ما أتعلمه الآن",
  description: "أبني صفحة شخصية خطوة خطوة."
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function boundedString(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.slice(0, maximum) : "";
}

function isCourse(value: unknown): value is LearnerGrowthCourse {
  return typeof value === "string" && COURSES.has(value);
}

function isProjectCourse(value: unknown): value is Exclude<LearnerGrowthProjectPart["course"], ""> {
  return typeof value === "string" && PROJECT_COURSES.has(value);
}

function course(value: unknown): LearnerGrowthCourse {
  return isCourse(value) ? value : "html";
}

function projectCourse(value: unknown): LearnerGrowthProjectPart["course"] {
  return isProjectCourse(value) ? value : "";
}

function isIdea(value: unknown): value is Record<string, unknown> & { text: string } {
  return isRecord(value) && typeof value["text"] === "string" && !!value["text"].trim();
}

function isSnapshot(value: unknown): value is Record<string, unknown> & { code: string } {
  return isRecord(value) && typeof value["code"] === "string" && !!value["code"].trim();
}

function parseDaily(value: unknown): LearnerDailyChallengeRecord {
  const stored = isRecord(value) ? value : {};
  const day = stored["day"];
  return {
    day: typeof day === "string" && DATE_PATTERN.test(day) ? day : "",
    completed: stored["completed"] === true,
    topic: boundedString(stored["topic"], 100),
    result: boundedString(stored["result"], 180)
  };
}

function parseIdeas(value: unknown): LearnerCuriosityIdea[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isIdea).slice(-12).map((item, index) => {
    const topicIndex = item["topicIndex"];
    return {
      id: boundedString(item["id"], 64) || `idea-${index}`,
      text: item.text.trim().slice(0, 160),
      course: course(item["course"]),
      topicIndex: typeof topicIndex === "number" && Number.isFinite(topicIndex) && topicIndex >= 0
        ? Math.floor(topicIndex)
        : 0,
      starterCode: boundedString(item["starterCode"], 2000),
      createdAt: boundedString(item["createdAt"], 32),
      tried: item["tried"] === true
    };
  });
}

function parseSnapshots(value: unknown): LearnerTinkerSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isSnapshot).slice(-12).map((item, index) => ({
    id: boundedString(item["id"], 64) || `snap-${index}`,
    title: typeof item["title"] === "string" && item["title"].trim()
      ? item["title"].trim().slice(0, 80)
      : "تجربة حرة",
    course: course(item["course"]),
    code: item.code.slice(0, 2000),
    note: boundedString(item["note"], 160),
    createdAt: boundedString(item["createdAt"], 32)
  }));
}

function parseProjectParts(value: unknown): LearnerGrowthProjectPart[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> & { id: string; label: string } =>
    isRecord(item) && typeof item["id"] === "string" && typeof item["label"] === "string"
  ).slice(-600).map(item => ({
    id: item.id.slice(0, 120),
    label: item.label.slice(0, 100),
    course: projectCourse(item["course"]),
    objective: boundedString(item["objective"], 240),
    code: boundedString(item["code"], 1200),
    note: boundedString(item["note"], 180)
  }));
}

function parseProjectData(value: unknown): LearnerProjectData {
  const stored = isRecord(value) ? value : {};
  const page = isRecord(stored["pageSection"]) ? stored["pageSection"] : {};
  const gallery = Array.isArray(stored["gallery"]) ? stored["gallery"] : [];
  const validPhotos = gallery.filter((photo): photo is Record<string, unknown> & { src: string } =>
    isRecord(photo) && typeof photo["src"] === "string" && photo["src"].length <= 80_000 &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo["src"])
  ).slice(-4).map(photo => ({
    id: boundedString(photo["id"], 100),
    src: photo.src,
    alt: boundedString(photo["alt"], 100),
    caption: boundedString(photo["caption"], 60)
  }));

  return {
    todos: Array.isArray(stored["todos"])
      ? stored["todos"].filter((item): item is string => typeof item === "string").slice(-60).map(item => item.slice(0, 80))
      : [],
    note: boundedString(stored["note"], 500),
    gallery: validPhotos,
    pageSection: isRecord(stored["pageSection"])
      ? {
          title: typeof page["title"] === "string" ? page["title"].slice(0, 60) : DEFAULT_PAGE_SECTION.title,
          description: typeof page["description"] === "string" ? page["description"].slice(0, 240) : DEFAULT_PAGE_SECTION.description
        }
      : { ...DEFAULT_PAGE_SECTION }
  };
}

export function parseLearnerGrowth(value: unknown): LearnerGrowthParseResult {
  if (!isRecord(value)) return { ok: false };
  return {
    ok: true,
    value: {
      raw: value,
      daily: parseDaily(value["daily"]),
      ideaQueue: parseIdeas(value["ideaQueue"]),
      tinkerSnapshots: parseSnapshots(value["tinkerSnapshots"]),
      projectParts: parseProjectParts(value["projectParts"]),
      projectData: parseProjectData(value["projectData"])
    }
  };
}
