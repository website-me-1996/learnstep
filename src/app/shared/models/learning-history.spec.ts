import {describe,it,expect} from "vitest";
import {emptyHistory,mergeHistory,historyReport,historyRow,parseHistory,HISTORY_DAY,HISTORY_LIMIT,HISTORY_BYTES,type HistoryRow,type StudyMethod} from "./learning-history";
const now=Date.UTC(2026,11,15,12),day=HISTORY_DAY;
function row(id:string,ago:number,pass:boolean,method:StudyMethod|null=null,track:"js"|"html"="js",error="output"):HistoryRow{return [now-ago*day,track,track+":0",id,0,pass?1:0,pass?"":error,method];}
describe("long-term learning history",()=>{
 it("keeps real evidence within 90 days, deduplicates and preserves voluntary method tags",()=>{
  const tagged=row("a",20,true,"trace"),untagged=row("a",20,true);
  const h=mergeHistory(emptyHistory(),[row("old",91,true),row("future",-1,true),untagged,tagged,row("b",60,false)],now);
  expect(h.rows).toHaveLength(2);expect(h.rows.find(r=>r[3]==="a")?.[7]).toBe("trace");
  expect(historyReport(h,now,30,"js").tasks).toBe(1);
  expect(historyReport(h,now,90,"js").tasks).toBe(2);
 });
 it("requires distinct tasks, three dates and comparable tracks; excludes repeats, technical failures and unknown methods",()=>{
  const rows:HistoryRow[]=[];
  for(let i=0;i<5;i++){rows.push(row("a"+i,10+i%3,true,"trace"),row("b"+i,5+i%3,i<3,"predict"));}
  rows.push(row("a0",1,false,"predict"),row("technical",1,false,"repair","js","unsupported"),row("other",1,true,"repair","html"),row("unknown",1,true));
  const h=mergeHistory(emptyHistory(),rows,now),r=historyReport(h,now,30,"js");
  expect(r.comparable).toBe(true);expect(r.comparison.find(x=>x.method==="trace")?.rate).toBe(100);
  expect(r.comparison.find(x=>x.method==="predict")?.rate).toBe(60);
  expect(r.comparison.find(x=>x.method==="repair")?.tasks).toBe(0);
 });
 it("never reclassifies a task first attempted outside the chosen window",()=>{
  const h=mergeHistory(emptyHistory(),[row("repeat",40,false),row("repeat",2,true,"trace")],now);
  expect(historyReport(h,now,30,"js").comparison.find(x=>x.method==="trace")?.tasks).toBe(0);
 });
 it("bounds storage, marks truncation and withholds comparisons from incomplete samples",()=>{
  const rows=Array.from({length:HISTORY_LIMIT+50},(_,i)=>row("x".repeat(100)+i,i%10+1,true,"trace"));
  const h=mergeHistory(emptyHistory(),rows,now);
  expect(h.rows.length).toBeLessThanOrEqual(HISTORY_LIMIT);
  expect(new TextEncoder().encode(JSON.stringify(h)).length).toBeLessThanOrEqual(HISTORY_BYTES);
  expect(h.droppedAt).not.toBeNull();expect(historyReport(h,now,30,"js").comparable).toBe(false);
 });
 it("rejects malformed history and does not retain code, prompts or arbitrary concept text",()=>{
  expect(parseHistory({version:2,rows:[],droppedAt:null})).toBeNull();
  const result=historyRow({kind:"attempt",at:now,track:"js",lessonId:"js:0",stepId:"step-1",passed:true,concept:"PRIVATE CODE"});
  expect(JSON.stringify(result)).not.toContain("PRIVATE CODE");
 });
});