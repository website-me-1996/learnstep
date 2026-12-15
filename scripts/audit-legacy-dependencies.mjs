// Inventory actual checked-out branch references. No deletions or claims of
// reachability: dynamic imports, generated assets and external callers need review.
import {execFileSync} from "node:child_process";
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
const files=execFileSync("git",["ls-files","-z"],{encoding:"utf8"}).split("\0").filter(Boolean);
const candidates=["angular-answer.js","html-answer-check.js","database-lesson-answer.js","database-lesson-plan.js","practice-check.js","practice-web-check.js","practice-feedback.js","practice-csharp-coach.js","practice-checkpoint.js","practice-output.js","practice-runners.js","practice-ui.js","csharp-runtime.js","csharp-dotnet-client.js","local-tutor.js","local-tutor-worker.js","guided-web-engine.js"];
const sources=files.filter(p=>/\.(?:[cm]?[jt]sx?|html|json|ya?ml|py|css|toml)$/.test(p)&&!/^(?:package-lock\.json|public\/|curriculum\/)|-lessons\.json$/.test(p));
const result=candidates.map(file=>({file,tracked:files.includes(file),references:[]}));
for(const path of sources){
 let content;try{content=readFileSync(path,"utf8");}catch{continue;}
 for(const item of result){
  if(path===item.file||path==="scripts/audit-legacy-dependencies.mjs")continue;
  if(content.includes(item.file))item.references.push({path,role:path.startsWith("src/app/")?"angular":/^(scripts\/|tests\/|\.github\/)|test\.[cm]?js$/.test(path)?"verification":"shared-or-legacy"});
 }
}
const report={commit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),scope:"literal filename references in tracked source/config files; not a complete dependency graph",modules:result};
mkdirSync("build/legacy-audit",{recursive:true});
writeFileSync("build/legacy-audit/references.json",JSON.stringify(report,null,2)+"\n");
for(const item of result)console.log("LEGACY_REFERENCE",item.file,JSON.stringify(item.references));
