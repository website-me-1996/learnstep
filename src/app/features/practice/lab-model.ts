import type { Lab } from "../../../../practice-catalog.js";
import { expandPracticeTemplate } from "./practice-check";
import { restoreCheckpoint } from "../../../../practice-checkpoint.js";

export type Pair=[string,string];
export interface Output {
  text?:string;
  name?:string;
  columns?:string[];
  rows?:(string|number|null)[][];
  params?:Record<string,string>;
}
export interface Step {
  id:string; kind:string; title:Pair; task:Pair; options?:Pair[]; correct?:number;
  hint?:Pair;detailHint?:Pair;tag?:string;attribute?:[string,string];property?:string;allowed?:string[];
  example?:Pair|string; canonical?:string; template?:string; selector?:string;
  depends?:string[]; cases?:PracticeCase[]; rows?:SqlCell[][]; ordered?:boolean; verify?:unknown; starter?:string; starterFrom?:string;
  table?:string; bridge?:{direction:string;query:string;parameter:string}; previewExpected?:string; measure?:{label:Pair};
}
export type SqlCell=string|number|null;
export interface PracticeCase {input?:string;setup?:string;params?:Record<string,string>;rows?:SqlCell[][];columns?:string[];output?:string}
export interface CompilerDiagnostic {id?:string;message?:string;severity?:string;line?:number|null;column?:number|null;templateLine?:number|null;learnerLine?:number;learnerColumn?:number;fromTemplateContext?:boolean}
export interface Result {
  code?:string|null; result?:Output; expected?:Output; error?:Pair; diagnostic?:string;
  evidence?:{input?:string;caseNumber:number;params?:Record<string,string>};
  diagnostics?:CompilerDiagnostic[];editStartLine?:number;editEndLine?:number;editStartColumnOffset?:number;exceptionType?:string|null;syntaxError?:boolean;
}
export interface Checkpoint {
  answers:{id:string;code:string|null;result?:Output}[];
  cursor:number;
  draft:{id:string;value:string}|null;
}

export function readLab(lab:Lab,raw:string|null){
  const saved=raw===null?{answers:[]}:JSON.parse(raw);
  if(!Array.isArray(saved?.answers)) throw new Error("Invalid answers");
  const state=restoreCheckpoint(lab,saved);
  if(state.answers.length!==saved.answers.length) throw new Error("Incompatible checkpoint");
  return state;
}

export function snippets(state:Checkpoint,end=state.cursor){
  const code:Record<string,string>={};
  for(const answer of state.answers.slice(0,end)) if(answer.code) code[answer.id]=answer.code;
  return code;
}

export function contextCode(lab:Lab,s:Step,code:Record<string,string>,marker:string){
  if(s.template) return expandPracticeTemplate(s.template,{...code,edit:s.kind==="angular"?"…":"// "+marker});
  if(s.kind==="css") return s.selector+" {\n  /* "+marker+" */\n}";
  if(s.kind==="js") return expandPracticeTemplate(lab.web?.js??"",{...code,[s.id]:"// "+marker});
  if(s.kind==="sql") return [...(s.depends??[]).map(id=>code[id]),s.cases?.[0]?.setup].filter(Boolean).join("\n");
  return "";
}

export function checkPreview(result:Result,expected:string|undefined,text:unknown,error?:string):Result {
  if(error) return {error:["تعذّر تشغيل الكود في المعاينة.","The preview could not run the code."],diagnostic:error};
  if(expected!==undefined && text!==expected) return {
    error:["قارن النص الظاهر بالنص المطلوب.","Compare the displayed text with the target."],
    result:{text:String(text??"")},expected:{text:expected}
  };
  return result;
}
