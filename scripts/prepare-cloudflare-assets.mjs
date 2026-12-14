// Isolated Cloudflare release packaging. Do not change normal Vite/Angular outputs.
import {cp,mkdir,readdir,stat,readFile,writeFile,rm,copyFile} from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const variants={legacy:"dist",angular:"build/angular-app/browser"};
const mode=process.argv[2];
if(!Object.hasOwn(variants,mode))throw Error("Use legacy or angular");
const source=variants[mode],dest="build/cloudflare-"+mode;
await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
await cp(source,dest,{recursive:true});
await copyFile("public/_headers",path.join(dest,"_headers"));
const max=25*1024*1024, chunkSize=12*1024*1024;
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const packed=[];
async function visit(dir){
  for(const item of await readdir(dir,{withFileTypes:true})){
    const full=path.join(dir,item.name);
    if(item.isDirectory()){await visit(full);continue;}
    if(!item.isFile())continue;
    const {size}=await stat(full);
    if(size<=max)continue;
    // Only split expected local model WASM, never silently hide unrelated files.
    if(!/^ort-wasm-simd-threaded\.(?:jsep|asyncify)-[\w-]+\.wasm$/.test(item.name)||path.relative(dest,dir)!=="assets")throw Error("Unexpected oversized asset: "+full);
    const data=await readFile(full),parts=[];
    for(let at=0,i=0;at<data.length;at+=chunkSize,i++){
      const bytes=data.subarray(at,at+chunkSize),name=item.name+".part-"+i;
      await writeFile(path.join(dir,name),bytes);
      parts.push({name,bytes:bytes.length});
    }
    const manifest={version:1,bytes:data.length,sha256:hash(data),parts};
    const restored=Buffer.concat(await Promise.all(parts.map(p=>readFile(path.join(dir,p.name)))));
    if(!restored.equals(data))throw Error("Asset roundtrip mismatch");
    await writeFile(full+".parts.json",JSON.stringify(manifest));
    await rm(full);
    packed.push({asset:path.relative(dest,full),bytes:data.length,parts:parts.length,sha256:manifest.sha256});
  }
}
await visit(dest);
if(mode==="angular"){
  const commit=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
  if(!/^[a-f0-9]{40}$/.test(commit))throw Error("Invalid build commit");
  await writeFile(path.join(dest,"learnstep-release.json"),JSON.stringify({schema:1,commit,mode}));
}
console.log("Cloudflare package",JSON.stringify({mode,dest,packed}));
