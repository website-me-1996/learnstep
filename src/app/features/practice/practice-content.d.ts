declare module "*practice-catalog.js" {
  type Pair = [string,string];
  export interface Lab {
    id:string; title:Pair; goal:Pair; track:string; topic:string; level:string;
    href?:string; steps:readonly import("./lab-model").Step[]; web?:{js?:string;initialPreview?:boolean}; fixture?:{tables:import("./lab-model").Output[]}; sketch?:Pair[];
  }
  export const practiceTracks:Record<string,{name:Pair;reward:string}>;
  export const practiceLabs:readonly Lab[];
  export const practiceLevels:Record<string,Pair>;
  export const practiceTopics:Record<string,Pair>;
}
declare module "*practice-checkpoint.js" {
  export function restoreCheckpoint(item:unknown,raw:unknown):import("./lab-model").Checkpoint;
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
declare module "*practice-check.js" {
  export const practiceInputLimit:number;
  export function expandPracticeTemplate(template:string,code:Record<string,string>):string;
  export function practiceStarter(step:unknown,code:Record<string,string>):string;
  export function checkPracticeStep(lab:unknown,step:unknown,input:string,code:Record<string,string>,runners:unknown,signal:AbortSignal):Promise<import("./lab-model").Result>;
}
declare module "*practice-output.js" {
  export const practicePreviewMessage:string;
  export function practiceFrameSource(lab:unknown,step:unknown,code:Record<string,string>,id:number):string;
}
declare module "*practice-web-check.js" {
  export function checkWebSnippet(step:unknown,input:string):import("./lab-model").Result;
}
declare module "*practice-feedback.js" {
  export function runnerFeedback(kind:string,diagnostic?:string):[string,string];
  export function sqlMismatch(actual:unknown,expected:unknown,ordered?:boolean):[string,string];
  export function consoleMismatch(actual:string,expected:string):[string,string];
  export function practiceGuidance(lab:unknown,step:unknown,result:unknown):[string,string][];
  export function classifyPracticeError(step:unknown,result:unknown,code:string):string;
  export function practiceJournalContext(lab:unknown,step:unknown,locale:string,track:string):{
    track:string;lessonId:string;stepId:string;publicConcept:string;activity:string
  };
}
declare module "*practice-csharp-coach.js" {
  export function buildCsharpHintOptions(options:object):{fallback:[string,string]};
  export function diagnoseCsharpAttempt(options:object):{summary:[string,string];pinpointLabel?:[string,string]}|null;
}
