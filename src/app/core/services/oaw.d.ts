declare module "*oaw-runtime.js" {
  export const DEFAULT_MODEL:{router:string;model:string};
  export function setModelConfiguration(value:{router:string;model:string;key:string;keyless:boolean}|null):void;
  export function modelConfiguration():{endpoint:string;model:string}|null;
  export function publicTopicHint(value:{track:string;title:string;english:boolean;signal:AbortSignal}):Promise<string>;
  export interface NetworkContact {origin:string;purpose:string;arguments?:unknown;signal:AbortSignal}
  export interface NetworkTrace {kind:string;name?:string;origin?:string;purpose?:string;message?:string}
  export interface NetworkRunOptions {signal:AbortSignal;onText?:(text:string)=>void}
  export interface NetworkRuntime {
    runLocal(request:string,options:NetworkRunOptions):Promise<{text:string}>;
    runPeer(url:string,request:string,options:NetworkRunOptions):Promise<{text:string}>;
  }
  export const learningSiteActions:Record<string,unknown>;
  export function createAgentRuntime(options:{
    consent:(details:NetworkContact)=>Promise<boolean>;
    trace:(event:NetworkTrace)=>void;
    actions:Record<string,unknown>;
  }):NetworkRuntime;
}
