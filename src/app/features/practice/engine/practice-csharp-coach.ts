import {
  buildCsharpHintOptions as buildCore,
  diagnoseCsharpAttempt as diagnoseCore,
  usableCsharpNarration as usableCore
} from "./practice-csharp-coach-core.ts";

export interface CsharpDiagnosis {
  summary: [string, string];
  pinpointLabel?: [string, string];
  [key: string]: unknown;
}

export interface CsharpHintOptionsResult {
  fallback: [string, string];
  [key: string]: unknown;
}

export function diagnoseCsharpAttempt(options: object): CsharpDiagnosis | null {
  return (diagnoseCore as (opts: object) => CsharpDiagnosis | null)(options);
}

export function buildCsharpHintOptions(options: object): CsharpHintOptionsResult {
  return (buildCore as unknown as (opts: object) => CsharpHintOptionsResult)(options);
}

export function usableCsharpNarration(value: unknown, option: unknown, prior?: unknown): boolean {
  return (usableCore as (v: unknown, o: unknown, p?: unknown) => boolean)(value, option, prior);
}
