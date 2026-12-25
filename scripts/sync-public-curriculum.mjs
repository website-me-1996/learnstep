// The six root JSON files are the canonical published curriculum.
// public copies are generated assets, never independent authored data.
import {mkdir,readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {lessonTracks} from "../curriculum-language.js";
const expected={html:54,css:94,js:119,database:134,angular:106,csharp:117};
export async function syncPublicCurriculum(){
 const files=await Promise.all(lessonTracks.map(async track=>{
  const name=track+"-lessons.json",bytes=await readFile(new URL("../"+name,import.meta.url));
  const data=JSON.parse(bytes.toString("utf8"));
  assert.equal(data.track,track);assert.equal(data.totalLessons,expected[track]);assert.equal(data.lessons.length,expected[track]);
  assert.equal(new Set(data.lessons.map(x=>x.id)).size,data.lessons.length,track+" duplicate lesson IDs");
  return {name,bytes};
 }));
 await mkdir(new URL("../public/",import.meta.url),{recursive:true});
 for(const {name,bytes} of files){
  const dest=new URL("../public/"+name,import.meta.url);
  let prior;try{prior=await readFile(dest);}catch(error){if(error.code!=="ENOENT")throw error;}
  if(!prior?.equals(bytes))await writeFile(dest,bytes);
  assert.ok((await readFile(dest)).equals(bytes),name+" generated asset mismatch");
 }
 console.log("Generated public curriculum from 624 canonical lessons.");
}
