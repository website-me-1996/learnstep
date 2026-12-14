// Read-only audit of actual generated artifacts against Workers Free asset limits.
import {readdir,stat} from "node:fs/promises";
import path from "node:path";
async function inventory(root,dir=root){
  const files=[];
  for(const item of await readdir(dir,{withFileTypes:true})){
    const full=path.join(dir,item.name);
    if(item.isDirectory())files.push(...await inventory(root,full));
    else if(item.isFile())files.push({file:path.relative(root,full),bytes:(await stat(full)).size});
  }
  return files;
}
let failures=0;
for(const root of ["dist","build/angular-app/browser","build/cloudflare-legacy","build/cloudflare-angular"]){
  const files=(await inventory(root)).sort((a,b)=>b.bytes-a.bytes);
  const oversized=files.filter(f=>f.bytes>25*1024*1024);
  const tooMany=files.length>20000;
  console.log("Cloudflare asset audit",JSON.stringify({root,files:files.length,largest:files.slice(0,6),oversized,tooMany}));
  if(root.startsWith("build/cloudflare-")&&(oversized.length||tooMany))failures++;
}
if(failures)process.exitCode=1;
