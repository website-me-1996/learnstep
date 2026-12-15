import test from "node:test";import assert from "node:assert/strict";
import {models,config,evaluateModel} from "../scripts/benchmark-heroku-tutors.mjs";
test("Heroku is disabled by default and only accepts official HTTPS origins",()=>{
 assert.throws(()=>config({}));assert.throws(()=>config({LEARNSTEP_ALLOW_PAID_AI:"true",INFERENCE_URL:"https://evil.example",INFERENCE_KEY:"secret"}));
 assert.equal(config({LEARNSTEP_ALLOW_PAID_AI:"true",INFERENCE_URL:"https://us.inference.heroku.com",INFERENCE_KEY:"test"}).url,"https://us.inference.heroku.com");
});
test("both supporting models use bounded server-side inference, not learner data",async()=>{
 for(const model of models){
 const output=await evaluateModel(model,{id:"test",ar:"الحقل 'price' غير موجود."},{url:"https://us.inference.heroku.com",key:"secret"},async(url,init)=>{
  const body=JSON.parse(init.body);assert.equal(body.model,model);assert.equal(body.max_tokens,256);assert.equal(init.redirect,"error");
  assert.equal(init.headers.Authorization,"Bearer secret");
  return new Response(JSON.stringify({choices:[{message:{content:"راجع تعريف الحقل price ثم تحقق من وجوده."}}]}),{status:200});
 });
 assert.ok(output.accepted);
 }
});
