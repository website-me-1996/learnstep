import type { ProgressSyncPayload as Payload } from "./src/app/shared/models/progress-sync.js";

export const ADAPTIVE_TOPICS: ReadonlySet<string>;
export function sameProgress(left:unknown,right:unknown):boolean;
export function mergeProgress(left:Payload,right:Payload):Payload;
export function createProgressStore(options:{
  storage: Pick<Storage,"getItem"|"setItem">;
  profileId:string;
  keys:{state:string;growth:string};
  angular:{
    read(id:string):Promise<unknown>;
    write(id:string,value:Payload["angular"]):Promise<boolean>;
  };
}):{
  snapshot():Promise<Payload>;
  apply(incoming:Payload,current:()=>boolean):Promise<boolean>;
};
