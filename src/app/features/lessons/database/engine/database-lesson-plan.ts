import {
  evaluateDatabaseSql as evaluateCore,
  prepareDatabaseLesson as prepareCore,
  sqlClauses as sqlClausesCore
} from "./database-lesson-plan-core.ts";
import type { Execute, Label, Plan, Scene, Table } from "../database-types.ts";

export interface DatabaseSqlCheckResult {
  code?: string;
  error?: Label;
  diagnostic?: string;
  result?: Table;
}

export function sqlClauses(sql: string): Record<string, { start: number; end: number; text: string }> {
  return sqlClausesCore(sql) as Record<string, { start: number; end: number; text: string }>;
}

export function prepareDatabaseLesson(lesson: unknown, execute: Execute): Promise<Plan | null> {
  return prepareCore(lesson, execute) as Promise<Plan | null>;
}

export function evaluateDatabaseSql(
  plan: Plan,
  scene: Scene,
  code: string,
  execute: Execute,
  signal: AbortSignal
): DatabaseSqlCheckResult | Promise<DatabaseSqlCheckResult> {
  return evaluateCore(plan, scene, code, execute, signal) as DatabaseSqlCheckResult | Promise<DatabaseSqlCheckResult>;
}
