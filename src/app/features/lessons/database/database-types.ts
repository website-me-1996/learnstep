export type Label = string | [string,string] | number | null;
export interface Table {
  name?: Label;
  columns: Label[];
  rows: Label[][];
  marks?: [number,Label][];
  empty?: [number,number][];
}
export interface InlineRun {
  kind: "text" | "strong" | "em" | "code" | "br";
  text: string;
}
export type ContentBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; runs: InlineRun[] }
  | { kind: "blockquote"; runs: InlineRun[] }
  | { kind: "list"; ordered: boolean; items: InlineRun[][] }
  | { kind: "table"; table: Table };
export type FlowNodeShape = "rect" | "cylinder" | "diamond" | "double-rect";
export interface FlowDiagramNode {
  id: string;
  shape: FlowNodeShape;
  lines: string[];
  groupId?: string;
}
export interface FlowDiagramEdge {
  from: string;
  to: string;
  arrow: "-->" | "<-->" | "---";
  label?: string;
  groupId?: string;
}
export interface FlowDiagramGroup {
  id: string;
  title: string;
  nodeIds: string[];
}
export interface VisualFlowDiagram {
  direction: "LR" | "TD";
  nodes: FlowDiagramNode[];
  edges: FlowDiagramEdge[];
  groups: FlowDiagramGroup[];
}
export interface SceneQuiz {
  id: string;
  question: string;
  options: string[];
  correct: number;
  explanation: string;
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
  blocks?: ContentBlock[];
  diagram?: VisualFlowDiagram | null;
  quizzes?: SceneQuiz[];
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
  binding: { sql?: string; labId?: string; labTitle?: [string, string] };
  recap?: Label;
}
export interface Answer {
  state: "" | "correct" | "solution";
  cells: string[];
  shaped: boolean;
  draft: string;
  scaffold?: true;
  quizChoices?: Record<string, number>;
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
