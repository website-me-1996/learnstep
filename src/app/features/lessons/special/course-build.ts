import type {WebContainer} from "@webcontainer/api";
import {isAllowedProjectPath} from "./angular-snippets";
import type {Files} from "./angular-session";

// Keep npm scripts, dependency declarations and build tooling under curriculum
// control. Never execute a replacement manifest from an imported workspace.
export function buildInputs(files:Files, starter:Files) {
  const entries=Object.entries(files);
  if (!starter["package.json"] || entries.length>120 ||
      entries.reduce((total,[,text])=>total+text.length,0)>4000000) throw new Error("limit");
  for (const [path] of entries) {
    if (!isAllowedProjectPath(path) || path.includes(":") ||
        (!path.startsWith("src/") && path!=="README.md" && files[path]!==starter[path])) throw new Error("config");
  }
  for (const path of Object.keys(starter)) {
    if (!path.startsWith("src/") && path!=="README.md" && files[path]!==starter[path]) throw new Error("config");
  }
  return entries;
}

export async function buildCourse(files:Files, starter:Files, signal:AbortSignal,
  log:(text:string)=>void, boot=async()=> (await import("@webcontainer/api")).WebContainer.boot({coep:"credentialless"})) {
  const entries=buildInputs(files,starter);
  signal.throwIfAborted();
  let vm:WebContainer|undefined;
  let bootTimer:ReturnType<typeof setTimeout>;
  let pending:ReturnType<typeof setTimeout>;
  let stopped=false;
  const stop=()=>{stopped=true;vm?.teardown();vm=undefined;};
  const ensureActive=()=>{if(stopped) throw new Error("cancelled");signal.throwIfAborted();};
  const work=async()=>{
    const instance=await boot();
    clearTimeout(bootTimer);
    if(stopped){instance.teardown();return;}
    vm=instance;
    for(const [path,text] of entries){
      ensureActive();
      const slash=path.lastIndexOf("/");
      if(slash>0) await instance.fs.mkdir(path.slice(0,slash),{recursive:true});
      ensureActive();
      await instance.fs.writeFile(path,text);
    }
    for(const args of [["install","--ignore-scripts","--no-audit","--no-fund"],["run","build"]]){
      ensureActive();
      const proc=await instance.spawn("npm",args);
      ensureActive();
      const output=proc.output.pipeTo(new WritableStream({write:text=>{if(!stopped) log(text);}}));
      const [exit]=await Promise.all([proc.exit,output]);
      ensureActive();
      if(exit!==0) throw new Error("build");
    }
    // This is a fresh container with no pre-existing output tree.
    ensureActive();
    const index=await instance.fs.readFile("dist/cinema/browser/index.html","utf-8");
    ensureActive();
    if(!index.trim()) throw new Error("output");
  };
  let abort!:()=>void;
  const cancellation=new Promise<never>((_,reject)=>{
    abort=()=>reject(new Error("cancelled"));
    signal.addEventListener("abort",abort,{once:true});
    bootTimer=setTimeout(()=>reject(new Error("boot_timeout")),15000);
    pending=setTimeout(()=>reject(new Error("timeout")),180000);
  });
  try {await Promise.race([work(),cancellation]);}
  finally {clearTimeout(bootTimer!);clearTimeout(pending!);signal.removeEventListener("abort",abort);stop();}
}
