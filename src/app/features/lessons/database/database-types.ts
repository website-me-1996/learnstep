export type Label = string | [string,string] | number | null;
export interface Table {
  name?: Label;
  columns: Label[];
  rows: Label[][];
  marks?: [number,Label][];
  empty?: [number,number][];
}
interface SceneBase {
  id: string;
  clause: Label;
  tables: Table[];
  prompt: Label;
  options?: [string,string][];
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
export type Scene = SceneBase & (
  | {kind:"choice"; options:[string,string][]; correct:number; aliases?:string[][]; expected?:undefined}
  | {kind:"cell"; expected:Label; alternatives?:Label[]}
  | {kind:"predict"; expected:Table; ordered?:boolean}
  | {kind:"sql"; expected?:Table|null; ordered?:boolean}
);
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
  scaffold?: true;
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
