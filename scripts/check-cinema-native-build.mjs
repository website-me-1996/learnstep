// Independent native compiler check of the exact authored project + browser manifest.
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";
import {browserBuildManifest,installArgs,compileArgs} from "../src/app/features/lessons/special/course-build-manifest.ts";
const course=JSON.parse(readFileSync(new URL("../angular-lessons.json",import.meta.url),"utf8"));
const dir=mkdtempSync(join(tmpdir(),"learnstep-cinema-"));
try{
 for(const [path,code] of Object.entries(course.starterFiles)){
  const dest=join(dir,path);mkdirSync(dirname(dest),{recursive:true});
  writeFileSync(dest,path==="package.json"?browserBuildManifest(code):code);
 }
 for(const args of [installArgs,compileArgs]){
  const result=spawnSync("npm",args,{cwd:dir,stdio:"inherit",timeout:240000});
  assert.equal(result.status,0,"Native Cinema failed: "+args.join(" "));
 }
 assert.ok(readFileSync(join(dir,"dist/cinema/browser/index.html"),"utf8").trim());
 console.log("Native Cinema Angular 22 production build verified (not WebContainer proof).");
}finally{rmSync(dir,{recursive:true,force:true});}
