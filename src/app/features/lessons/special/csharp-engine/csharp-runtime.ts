import {
  CSharpError as CSharpErrorCore,
  RUNTIME_LABEL as RUNTIME_LABEL_CORE,
  checkChallenge as checkChallengeCore,
  parseProgram as parseProgramCore,
  runProgram as runProgramCore
} from "./csharp-runtime-core.ts";

export interface TraceItem {
  line: number;
  action: string;
  source: string;
  output: string;
  variables: Record<string, { value: unknown; type: string }>;
}

export interface Run {
  output: string;
  trace: TraceItem[];
}

export interface CheckChallengeResult {
  passed: boolean;
  result?: Run;
  message?: string;
  error?: { line: number; code: string; message: string };
}

export const RUNTIME_LABEL: string = RUNTIME_LABEL_CORE;
export const CSharpError = CSharpErrorCore;
export const parseProgram = parseProgramCore;

export function runProgram(code: string, inputs: object = {}, stdin = ""): Run {
  return runProgramCore(code, inputs, stdin) as Run;
}

export function checkChallenge(
  code: string,
  challenge: object,
  baseline: string | null = null,
  stdin = ""
): CheckChallengeResult {
  const fn = checkChallengeCore as (
    source: string,
    item: object,
    baselineOutput?: string | null,
    input?: string
  ) => unknown;
  return fn(code, challenge, baseline, stdin) as CheckChallengeResult;
}
