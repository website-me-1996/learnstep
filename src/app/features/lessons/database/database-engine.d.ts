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
