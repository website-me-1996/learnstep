// Exercises the Cloudflare D1 runtime using loopback only. No account credentials.
import assert from "node:assert/strict";
const origin="http://127.0.0.1:8796";
const snapshot=value=>({version:1,local:{"khotwa-growth-v1":value},workspaces:{}});
async function read(id){const r=await fetch(origin+"/fixture/"+id);assert.equal(r.status,200,await r.clone().text());return r.json();}
function put(id,value,revision){return fetch(origin+"/fixture/"+id,{method:"PUT",headers:{"If-Match":'"'+revision+'"',"Content-Type":"application/json"},body:JSON.stringify(snapshot(value))});}
let ready=false;
for(let i=0;i<60;i++){
  try{const r=await fetch(origin+"/fixture/A",{signal:AbortSignal.timeout(1000)});if(r.ok){ready=true;break;}}catch{}
  await new Promise(resolve=>setTimeout(resolve,1000));
}
assert.ok(ready,"Local D1 Worker did not start");
assert.equal((await read("A")).revision,0);
const large="ع".repeat(250000);
const created=await put("A",large,0);
assert.equal(created.status,200,await created.text());
assert.equal((await read("A")).snapshot.local["khotwa-growth-v1"],large);
assert.equal((await read("B")).revision,0);
const competing=await Promise.all([put("A","device-1",1),put("A","device-2",1)]);
assert.deepEqual(competing.map(r=>r.status).sort(),[200,412]);
const latest=await read("A");
assert.equal(latest.revision,2);
assert.ok(["device-1","device-2"].includes(latest.snapshot.local["khotwa-growth-v1"]));
assert.equal((await put("B","isolated",0)).status,200);
assert.equal((await read("A")).revision,2);
assert.equal((await read("B")).snapshot.local["khotwa-growth-v1"],"isolated");
console.log("Local D1 runtime: applied migration, multi-chunk Unicode, concurrent CAS, account isolation passed");
