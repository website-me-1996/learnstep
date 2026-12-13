declare module "*practice-catalog.js" {
  type Pair = [string,string];
  export interface Lab {
    id:string; title:Pair; goal:Pair; track:string; topic:string; level:string;
    href?:string; steps:readonly {id:string}[];
  }
  export const practiceTracks:Record<string,{name:Pair}>;
  export const practiceLabs:readonly Lab[];
  export const practiceLevels:Record<string,Pair>;
  export const practiceTopics:Record<string,Pair>;
}
declare module "*practice-checkpoint.js" {
  export function restoreCheckpoint(item:unknown,raw:unknown):{answers:unknown[];draft:unknown};
}
declare module "*guided-web-steps.js" {
  type Pair=[string,string];
  export interface BuildStep {
    id:string; phase:"plan"|"html"|"css"|"js"; kind:string;
    task:Pair; title:Pair; hint?:Pair; done:Pair; example?:Pair; edit?:Pair; starter?:string;
    choices?:Pair[]; retry?:Pair; decision?:{correct:number;prompt:Pair;options:Pair[];retry:Pair};
  }
  export const buildSteps:readonly BuildStep[];
}
declare module "*guided-web-engine.js" {
  type Files={html:string;css:string;js:string};
  export const maxInputLength:number;
  export function restoreBuildAnswers(input:unknown):(string|true)[];
  export function checkBuildAnswer(step:unknown,code:string,answers:unknown[]):{code?:string;error?:[string,string]};
  export function buildFiles(answers:unknown[]):Files;
  export function makeBuildPage(files:Files,options:{lang:string;title:string;previewScript?:string}):string;
  export function classifyGuidedError(step:unknown,error:unknown,code:string):string;
}
