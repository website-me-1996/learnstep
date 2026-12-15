import {COURSE_TRACKS,isCourseTrack,type CourseTrack} from "./curriculum";
import type {TrackCompletion} from "../../core/services/track-completion.service";
export interface CompletionCertificate {id:string;track:CourseTrack;name:string;issuedAt:number;lessons:number}
export const certificateKey=(profile:string)=>"learnstep-certificates-v1:"+profile;
export function eligible(row:TrackCompletion|undefined):boolean {
 return !!row&&Number.isSafeInteger(row.total)&&row.total!>0&&row.completed===row.total;
}
export function certificateName(value:string):string{return value.replace(/\s+/g," ").trim().slice(0,80);}
export function parseCertificates(raw:unknown):CompletionCertificate[]|null{
 if(raw===null)return [];
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const v=raw as {version?:unknown;items?:unknown};
 if(v.version!==1||!Array.isArray(v.items)||v.items.length>COURSE_TRACKS.length)return null;
 const tracks=new Set<CourseTrack>(),ids=new Set<string>(),out:CompletionCertificate[]=[];
 for(const item of v.items){
  if(!item||typeof item!=="object"||!isCourseTrack(item.track)||tracks.has(item.track)||
     typeof item.id!=="string"||!/^LS-[a-f0-9-]{36}$/.test(item.id)||ids.has(item.id)||
     typeof item.name!=="string"||!item.name||certificateName(item.name)!==item.name||
     !Number.isSafeInteger(item.issuedAt)||item.issuedAt<=0||
     !Number.isSafeInteger(item.lessons)||item.lessons<=0)return null;
  tracks.add(item.track);ids.add(item.id);
  out.push({id:item.id,track:item.track,name:item.name,issuedAt:item.issuedAt,lessons:item.lessons});
 }
 return out;
}
