declare module "*practice-runners.js" {
  export function createPracticeRunners(status: undefined, worker: () => Worker): {
    sql: import("./database-types").Execute;
    stop(): void;
  };
}
declare module "*database-lesson-plan.js" {
  type Plan = import("./database-types").Plan;
  type Execute = import("./database-types").Execute;
  export function prepareDatabaseLesson(lesson: unknown, execute: Execute): Promise<Plan | null>;
  type Check = { code?: string; error?: import("./database-types").Label; diagnostic?: string; result?: import("./database-types").Table };
  export function evaluateDatabaseSql(plan: Plan, scene: import("./database-types").Scene, code: string, execute: Execute, signal: AbortSignal): Check | Promise<Check>;
}
declare module "*database-lesson-answer.js" {
  type Scene = import("./database-types").Scene;
  type Answer = import("./database-types").Answer;
  export function databaseLessonVerification(plan:import("./database-types").Plan, session:import("./database-types").Session): {verified:boolean; firstUnverifiedIndex:number};
  export function databaseVisualRecord(plan: import("./database-types").Plan, saved: unknown): import("./database-types").Session;
  export function databaseResultDraft(scene: Scene, answer: Answer): import("./database-types").Table | null;
  export function evaluateDatabaseAnswer(scene: Scene, value: string | number, answer: Answer): import("./database-types").Outcome;
}
