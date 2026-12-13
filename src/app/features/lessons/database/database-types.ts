export type Label = string | [string,string] | number | null;
export interface Table {
  name?: Label;
  columns: Label[];
  rows: Label[][];
  marks?: [number,Label][];
  empty?: [number,number][];
}
export interface Scene {
  id: string;
  kind: "choice" | "cell" | "predict" | "sql";
  clause: Label;
  tables: Table[];
  prompt: Label;
  options?: Label[];
  acceptText?: boolean;
  after?: Table;
  context?: Label;
  note?: Label;
  hint?: Label;
  detail?: Label;
  effect?: Label;
  focus?: Label;
  retry?: Label;
  field?: Label;
  full?: boolean;
  line?: string;
  showLineAfter?: boolean;
  starter?: string;
}
export interface Plan {
  revision: number;
  scenes: Scene[];
  binding: { sql?: string };
  recap?: Label;
}
export interface Answer {
  state: "" | "correct" | "solution";
  cells: string[];
  shaped: boolean;
  draft: string;
}
export interface Session {
  cursor: number;
  answers: Record<string, Answer>;
  revision: number;
}
export interface Outcome {
  status: string;
  errorType?: string;
  shaped?: boolean;
  cells?: string[];
  feedback?: Label;
  diagnostic?: string;
  result?: Table;
}
export type Execute = (request: unknown) => Promise<Table>;
