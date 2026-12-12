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

export interface LearnerGrowthReadModel {
  raw: Readonly<Record<string, unknown>>;
  daily: LearnerDailyChallengeRecord;
  ideaQueue: readonly LearnerCuriosityIdea[];
  tinkerSnapshots: readonly LearnerTinkerSnapshot[];
}

export type LearnerGrowthParseResult =
  | { ok: true; value: LearnerGrowthReadModel }
  | { ok: false };

const COURSES = new Set<string>(["html", "css", "js", "database", "angular", "csharp"]);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function boundedString(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.slice(0, maximum) : "";
}

function isCourse(value: unknown): value is LearnerGrowthCourse {
  return typeof value === "string" && COURSES.has(value);
}

function course(value: unknown): LearnerGrowthCourse {
  return isCourse(value) ? value : "html";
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

export function parseLearnerGrowth(value: unknown): LearnerGrowthParseResult {
  if (!isRecord(value)) return { ok: false };
  return {
    ok: true,
    value: {
      raw: value,
      daily: parseDaily(value["daily"]),
      ideaQueue: parseIdeas(value["ideaQueue"]),
      tinkerSnapshots: parseSnapshots(value["tinkerSnapshots"])
    }
  };
}
