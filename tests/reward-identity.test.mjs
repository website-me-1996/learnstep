import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {canonicalLessonId,canonicalStar,distinctStars,lessonAliases} from "../reward-identity.js";
import {createStarLedger} from "../learner-rewards.js";
import {mergeProgress} from "../progress-sync-data.js";
test("aliases match every authored legacy ID, without guessing unknown IDs",()=>{
  for(const track of ["html","css","js","database"]){
    const lessons=JSON.parse(readFileSync(new URL("../"+track+"-lessons.json",import.meta.url),"utf8")).lessons;
    assert.equal(Object.keys(lessonAliases[track]).length,lessons.length);
    for(const lesson of lessons)assert.equal(canonicalLessonId(track,lesson.id),lesson.legacyId);
  }
  assert.equal(canonicalLessonId("html","html-01-unknown"),"html-01-unknown");
  assert.equal(canonicalLessonId("css","html-01-introduction"),"html-01-introduction");
});
test("legacy and Angular aliases merge, while different steps and prediction awards stay distinct",()=>{
  const old=JSON.stringify(["attempt","html","html:0","edit-0"]);
  const modern=JSON.stringify(["attempt","html","html-01-introduction","edit-0"],null,1);
  const prediction=JSON.stringify(["prediction","html","html:0","edit-0"]);
  const next=JSON.stringify(["attempt","html","html:0","edit-1"]);
  assert.equal(canonicalStar(modern),old);
  assert.equal(distinctStars([old,modern,prediction,next,"bad"]).length,3);
  assert.equal(mergeProgress({stars:[old,prediction]},{stars:[modern,next]}).stars.length,3);
  const records=new Map([["learnstep-stars-v1:default",JSON.stringify([modern])]]);
  const device={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)};
  const ledger=createStarLedger(device);
  assert.equal(ledger.count("default"),1);
  assert.equal(ledger.award("default",{track:"html",lessonId:"html:0",stepId:"edit-0"},"attempt"),false);
  assert.equal(ledger.award("learner-other",{track:"html",lessonId:"html:0",stepId:"edit-0"},"attempt"),true);
});
