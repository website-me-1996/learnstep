import test from "node:test";
import assert from "node:assert/strict";
import {serveModelAsset} from "../cloudflare-model-assets.js";
import {assetInfo,hubAsset,stagingModelOrigin,modelChunkBytes} from "../model-asset-paths.js";
const info=assetInfo("light","tokenizer_config.json");
const req=(path=info.path,options)=>new Request(stagingModelOrigin+path,options);
test("only the two pinned public model files are downloadable",async()=>{
 assert.equal(hubAsset(info.url).path,info.path);
 assert.equal(hubAsset(info.url.replace(info.revision,"main")).path,info.path);
 assert.equal(hubAsset("https://evil.example/"+info.path),null);
 assert.equal(hubAsset(info.url+"?secret=x"),null);
 for(const path of [info.path.replace(info.revision,"main"),info.path.replace("tokenizer_config.json","private.txt"),info.path+"?url=https://evil.example",info.path.replace("light","__proto__")]){
  assert.equal((await serveModelAsset(req(path),()=>{throw Error("unexpected");})).status,404);
 }
 assert.equal((await serveModelAsset(req(info.path,{method:"POST"}))).status,405);
 assert.equal((await serveModelAsset(new Request("https://learn-step.dev"+info.path))).status,404);
 assert.equal(await serveModelAsset(req("/api/account/v1/status")),null);
});
test("follows bounded Hub CDN redirects without passing incoming secrets",async()=>{
 let calls=[];
 const r=await serveModelAsset(req(info.path,{headers:{Cookie:"secret",Authorization:"Bearer secret"}}),async(url,options)=>{
  calls.push(url);
  assert.deepEqual(options.headers,{"Accept-Encoding":"identity"});
  assert.equal(options.redirect,"manual");
  if(calls.length===1)return new Response(null,{status:302,headers:{Location:"https://cdn-lfs-us-1.hf.co/test?signature=fixture"}});
  return new Response('{"ok":true}',{headers:{"Content-Type":"application/json","Content-Length":"11"}});
 });
 assert.deepEqual(calls,[info.url,"https://cdn-lfs-us-1.hf.co/test?signature=fixture"]);
 assert.equal(r.status,200);assert.equal(r.headers.get("X-Learnstep-Model-Assets"),"2");
 assert.deepEqual(await r.json(),{ok:true});
});
test("rejects untrusted redirects, HTML responses and excessive declared bytes",async()=>{
 for(const response of [new Response(null,{status:302,headers:{Location:"https://hf.co.evil.example/test"}}),
   new Response("<html>denied</html>",{headers:{"Content-Type":"text/html"}}),
   new Response("x",{headers:{"Content-Length":"99999999999"}})]){
  let calls=0;const r=await serveModelAsset(req(),async()=>{calls++;return response;});
  assert.equal(r.status,502);assert.equal(calls,1);
 }
});

test("strict bounded range forwarding and complete partial response",async()=>{
 const weight=assetInfo("balanced","onnx/model_quantized.onnx"),start=modelChunkBytes,end=start+modelChunkBytes-1,total=start+3;
 const response=await serveModelAsset(req(weight.path,{headers:{Range:"bytes="+start+"-"+end}}),async(url,options)=>{
  assert.equal(options.headers.Range,"bytes="+start+"-"+end);
  return new Response(Uint8Array.of(7,8,9),{status:206,headers:{"Content-Range":"bytes "+start+"-"+(total-1)+"/"+total}});
 });
 assert.equal(response.status,206);
 assert.deepEqual(new Uint8Array(await response.arrayBuffer()),Uint8Array.of(7,8,9));
 const full=await serveModelAsset(req(weight.path,{headers:{Range:"bytes=0-"+(modelChunkBytes-1)}}),async()=>new Response("whole file"));
 assert.equal(full.status,502);
 assert.equal((await serveModelAsset(req(weight.path,{headers:{Range:"bytes=0-"}}),()=>{throw Error("unexpected");})).status,416);
 const truncated=await serveModelAsset(req(weight.path,{headers:{Range:"bytes="+start+"-"+end}}),async()=>new Response(Uint8Array.of(7),{status:206,headers:{"Content-Range":"bytes "+start+"-"+(total-1)+"/"+total}}));
 assert.equal(truncated.status,502);
});
