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

test("blank primary response does not hide final text; reasoning stays private",()=>{
 assert.equal(extractProbeText({choices:[{message:{content:"",reasoning_content:"private"}}],output_text:"final"}),"final");
 assert.equal(extractProbeText({choices:[{message:{content:[{type:"reasoning",text:"private"},{type:"text",text:"final"}]}}]}),"final");
 assert.equal(extractProbeText({choices:[{message:{reasoning_content:"private"}}]}),"");
 assert.equal(extractProbeText({response:{output_text:"nested final"}}),"nested final");
});
test("trusted fixture is returned even for invented identifiers or solution leakage",async()=>{
 const {env}=setup();
 env.AI.run=async()=>({response:"راجع العلاقة بين DeptCode و DepartmentID."});
 let body=await (await aiProbe(req("role=review&fixture=sql"),env)).json();
 assert.equal(body.assessment.status,"rejected");
 assert.ok(body.assessment.issues.includes("unknown_identifier"));
 assert.doesNotMatch(body.text,/DeptCode/);
 assert.match(body.candidate,/DeptCode/);
 env.AI.run=async()=>({response:"الفهرس والطول length؛ استخدم i < arr.length"});
 body=await (await aiProbe(req(),env)).json();
 assert.ok(body.assessment.issues.includes("possible_solution_or_unsafe"));
 assert.doesNotMatch(body.text,/i < arr.length/);
});
test("empty, truncated and failed inference use trusted text without extra requests",async()=>{
 const {env}=setup();let calls=0;
 env.AI.run=async()=>{calls++;return {choices:[{message:{reasoning_content:"private"},finish_reason:"length"}],usage:{completion_tokens:512}}};
 let r=await aiProbe(req("role=review&fixture=names"),env),body=await r.json();
 assert.equal(r.status,200);assert.equal(body.assessment.status,"empty");
 assert.equal(body.finish,"length");assert.equal(body.usage.output,512);
 assert.equal(body.candidate,null);assert.match(body.text,/خمس دقائق/);assert.equal(calls,1);
 env.AI.run=async()=>{calls++;throw Error("private provider error")};
 body=await (await aiProbe(req("role=review&fixture=names"),env)).json();
 assert.equal(body.assessment.status,"inference_failed");assert.equal(body.source,"trusted_fallback");assert.equal(body.candidate,null);assert.equal(calls,2);
 assert.doesNotMatch(JSON.stringify(body),/private provider error/);
});
test("a grounded draft is not declared semantically verified",async()=>{
 const {env}=setup();
 const body=await (await aiProbe(req(),env)).json();
 assert.equal(body.assessment.status,"needs_manual_review");
 assert.equal(body.source,"trusted_fixture");
 assert.notEqual(body.text,body.candidate);
});
