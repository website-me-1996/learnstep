import {COURSE_TRACKS,isCourseTrack,type CourseTrack} from "./curriculum";
export interface CompletionLesson {id:string;legacyId?:string;revision?:number;steps:readonly {id:string;stdin?:string}[]}
export interface CompletionTrack {track:CourseTrack;totalLessons:number;lessons:readonly CompletionLesson[]}
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown):x is string=>typeof x==="string"&&!!x.trim();
export function parseCompletionIndex(raw:unknown):readonly CompletionTrack[]{
 const bad=()=>{throw new Error("Invalid completion index.");};
 if(!record(raw)||raw["version"]!==1||!Array.isArray(raw["tracks"])||raw["tracks"].length!==COURSE_TRACKS.length)return bad();
 const tracks=new Map<CourseTrack,CompletionTrack>();
 for(const item of raw["tracks"]){
  if(!record(item)||!isCourseTrack(item["track"])||tracks.has(item["track"])||!Array.isArray(item["lessons"])||!Number.isSafeInteger(item["totalLessons"])||item["totalLessons"]!==item["lessons"].length||!item["lessons"].length)return bad();
  const track=item["track"],ids=new Set<string>();
  const lessons:CompletionLesson[]=item["lessons"].map((l:unknown)=>{
   if(!record(l)||!text(l["id"])||ids.has(l["id"])||!Array.isArray(l["steps"])||(l["legacyId"]!==undefined&&!text(l["legacyId"])))return bad();
   ids.add(l["id"]);
   if(track==="csharp"&&(!Number.isSafeInteger(l["revision"])||Number(l["revision"])<=0))return bad();
   const steps=l["steps"].map((s:unknown)=>{
    if(!record(s)||!text(s["id"])||(s["stdin"]!==undefined&&typeof s["stdin"]!=="string"))return bad();
    return {id:s["id"],stdin:s["stdin"] as string|undefined};
   });
   return {id:l["id"],legacyId:l["legacyId"] as string|undefined,revision:l["revision"] as number|undefined,steps};
  });
  tracks.set(track,{track,totalLessons:lessons.length,lessons});
 }
 return COURSE_TRACKS.map(t=>tracks.get(t)??bad());
}
