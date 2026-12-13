declare module "*oaw-runtime.js" {
  export const DEFAULT_MODEL:{router:string;model:string};
  export function setModelConfiguration(value:{router:string;model:string;key:string;keyless:boolean}|null):void;
  export function modelConfiguration():{endpoint:string;model:string}|null;
  export function publicTopicHint(value:{track:string;title:string;english:boolean;signal:AbortSignal}):Promise<string>;
}
