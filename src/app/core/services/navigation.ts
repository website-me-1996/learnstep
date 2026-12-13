import type { CourseLesson } from "../../shared/models/curriculum";
import type { LearnerResumeSelection } from "../../shared/models/learner-resume";

export function legacyPath(fragment: string): string | null {
  const hash = fragment.toLowerCase();
  if (/^(home|progress|settings|project|build-page|practice(?:\/[a-z0-9_-]+){0,2})$/.test(hash)) {
    return "/" + hash;
  }
  if (hash === "courses") return "/learning-paths";
  if (hash === "angular" || hash === "csharp") return "/learning-paths/" + hash;
  return null;
}

export function resumePath(selection: LearnerResumeSelection, lessons: readonly CourseLesson[]) {
  const base = "/learning-paths/" + selection.track;
  const matches = lessons.filter(lesson => selection.kind === "track"
    ? lesson.id === selection.lessonId : lesson.legacyId === selection.legacyId);
  if (matches.length !== 1) return base;
  const offset = selection.kind === "lesson" && selection.completed ? 1 : 0;
  const target = lessons[lessons.indexOf(matches[0]) + offset];
  return target ? base + "/" + target.id : base;
}

export function returnToList(from: string, to: string) {
  return (to === "/learning-paths" && /^\/learning-paths\/[^/]+$/.test(from)) ||
    (/^\/learning-paths\/[^/]+$/.test(to) && from.startsWith(to + "/")) ||
    (/^\/practice(?:\/[^/]+)?$/.test(to) && /^\/practice\/[^/]+\/[^/]+$/.test(from) && from.startsWith(to + "/")) ||
    ((to === "/practice" || to === "/practice/web") && from === "/build-page");
}
