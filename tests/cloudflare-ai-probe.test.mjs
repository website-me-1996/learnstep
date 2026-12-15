import test from "node:test";
import assert from "node:assert/strict";
import {aiProbe,reserveProbe,MODELS,FIXTURES,extractProbeText} from "../cloudflare-ai-probe.js";
const origin="https://learnstep-staging.ahmed-esssam-ashour.workers.dev",secret="test-only-secret-".repeat(3);
const req=(query="role=arabic&fixture=loop",key=secret,host=origin,method="POST")=>new Request(host+"/api/ai-probe/v1?"+query,{method,headers:{"X-AI-Probe-Secret":key}});
function setup(){
 let calls=0,reservations=0;
 const env={ACCOUNT_ORIGIN:origin,AI_PROBE_SECRET:secret,AI:{run:async(model,input)=>{calls++;assert.ok(Object.values(MODELS).includes(model));assert.equal(input.max_tokens,512);assert.ok(Object.values(FIXTURES).includes(input.messages[1].content));return {response:"راجع حدود المصفوفة وقارن آخر فهرس مع length.",usage:{total_tokens:30}};}},LEARNER_PROGRESS:{idFromName:n=>n,get:()=>({fetch:async()=>{reservations++;return new Response(null,{status:reservations<=9?200:429});}})}};
 return {env,calls:()=>calls};
}
test("only an authenticated staging operator can run fixed cases",async()=>{
 const {env,calls}=setup();
 for(const r of [req(undefined,"wrong"),req(undefined,secret,"https://learn-step.dev"),req("role=unknown&fixture=loop"),req("role=arabic&fixture=loop&prompt=private"),req(undefined,secret,origin,"GET")])assert.ok((await aiProbe(r,env)).status>=400);
 assert.equal((await aiProbe(req(),{...env,AI_PROBE_SECRET:undefined})).status,404);
 assert.equal(calls(),0);
 for(const role of Object.keys(MODELS)){
  const r=await aiProbe(req("role="+role+"&fixture=loop"),env);assert.equal(r.status,200);assert.equal((await r.json()).model,MODELS[role]);
 }
 assert.equal(calls(),3);
 for(let i=0;i<6;i++)assert.equal((await aiProbe(req(),env)).status,200);
 assert.equal((await aiProbe(req(),env)).status,429);assert.equal(calls(),9);
});
test("durable budget caps requests and resets on the next UTC day",async()=>{
 const data=new Map(),storage={transaction:async fn=>fn({get:async k=>data.get(k),put:async(k,v)=>data.set(k,v)})};
 for(let i=0;i<9;i++)assert.equal(await reserveProbe(storage,0),true);
 assert.equal(await reserveProbe(storage,0),false);
 assert.equal(await reserveProbe(storage,86400000),true);
});
test("response extraction handles common response formats without returning reasoning",()=>{
 assert.equal(extractProbeText({choices:[{message:{content:"hello",reasoning_content:"private"}}]}),"hello");
 assert.equal(extractProbeText({response:"ok"}),"ok");
 assert.equal(extractProbeText({output:[{type:"reasoning",content:[]},{type:"message",content:[{type:"output_text",text:"answer"}]}]}),"answer");
});

test("accepts zero-byte POST streams, rejects every nonempty body before budget or inference",async()=>{
 const {env,calls}=setup();
 const url=origin+"/api/ai-probe/v1?role=review&fixture=loop";
 const make=(body,extra={})=>new Request(url,{method:"POST",headers:{"X-AI-Probe-Secret":secret,...extra},body,duplex:"half"});
 for(const body of [" ","{}",new Uint8Array([0]),new ReadableStream({start(c){c.enqueue(new Uint8Array([1]));c.close();}})]){
  const response=await aiProbe(make(body),env);
  assert.equal(response.status,400);assert.equal((await response.json()).error,"body_not_allowed");
 }
 assert.equal(calls(),0);
 assert.equal((await aiProbe(make("",{"Content-Length":"3"}),env)).status,400);
 assert.equal((await aiProbe(make("",{"Content-Length":"0"}),env)).status,200);
 assert.equal((await aiProbe(make(new ReadableStream({start(c){c.close();}})),env)).status,200);
 assert.equal(calls(),2);
});
