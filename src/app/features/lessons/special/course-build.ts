import type {WebContainer} from "@webcontainer/api";
import {isAllowedProjectPath} from "./angular-snippets";
import type {Files} from "./angular-session";
import {browserBuildManifest,installArgs,compileArgs} from "./course-build-manifest";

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
  const manifest=browserBuildManifest(starter['package.json']);
  signal.throwIfAborted();
  let vm:WebContainer|undefined;
  let bootTimer:ReturnType<typeof setTimeout>;
  let pending:ReturnType<typeof setTimeout>;
  let stopped=false;
  const stop=()=>{stopped=true;vm?.teardown();vm=undefined;};
  const ensureActive=()=>{if(stopped) throw new Error("cancelled");signal.throwIfAborted();};
  const work=async()=>{
    log("[WebContainer] Starting browser runtime…\n");
    let instance:WebContainer;
    try{instance=await boot();}catch{throw new Error("boot_failed");}
    clearTimeout(bootTimer);
    if(stopped){instance.teardown();return;}
    vm=instance;
    for(const [path,text] of entries){
      ensureActive();
      const slash=path.lastIndexOf("/");
      if(slash>0) await instance.fs.mkdir(path.slice(0,slash),{recursive:true});
      ensureActive();
      await instance.fs.writeFile(path,path==='package.json'?manifest:text);
    }
    const commands=[
      {command:"node",args:["--version"],stage:"node",failure:"node_failed"},
      {command:"npm",args:["--version"],stage:"npm",failure:"npm_failed"},
      {command:"npm",args:installArgs,stage:"install",failure:"install_failed"},
      {command:"npm",args:compileArgs,stage:"compile",failure:"compile_failed"}
    ];
    for(const {command,args,stage,failure} of commands){
      ensureActive();
      log("\n["+stage+"] "+command+" "+args.join(" ")+"\n");
      try{
        const proc=await instance.spawn(command,args);
        ensureActive();
        const output=proc.output.pipeTo(new WritableStream({write:text=>{if(!stopped)log(text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,""));}}));
        const [exit]=await Promise.all([proc.exit,output]);
        ensureActive();
        if(exit!==0){log("\n["+stage+"] exit "+exit+"\n");throw new Error(failure);}
      }catch{ensureActive();throw new Error(failure);}
    }
    // This is a fresh container with no pre-existing output tree.
    ensureActive();
    let index:string;
    try{index=await instance.fs.readFile("dist/cinema/browser/index.html","utf-8");}catch{ensureActive();throw new Error("output");}
    ensureActive();
    if(!index.trim()) throw new Error("output");
    log("\n[output] Verified dist/cinema/browser/index.html\n");
  };
  let abort!:()=>void;
  const cancellation=new Promise<never>((_,reject)=>{
    abort=()=>reject(new Error("cancelled"));
    signal.addEventListener("abort",abort,{once:true});
    bootTimer=setTimeout(()=>reject(new Error("boot_timeout")),60000);
    pending=setTimeout(()=>reject(new Error("timeout")),240000);
  });
  try {await Promise.race([work(),cancellation]);}
  finally {clearTimeout(bootTimer!);clearTimeout(pending!);signal.removeEventListener("abort",abort);stop();}
}
