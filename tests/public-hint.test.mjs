import test from "node:test";
import assert from "node:assert/strict";
import {publicTopicHint,setModelConfiguration,modelConfiguration} from "../public/oaw-runtime.js";

test("external lesson hints send public topics only, without tools, and reject markup",async t=>{
  const data={track:"js",title:"Arrays",english:true,excerpt:"PRIVATE",profile:"student42"};
  const old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old;setModelConfiguration(null);});
  let calls=0;
  globalThis.fetch=async(url,options)=>{
    calls++;
    assert.equal(url,"https://example.org/v1/chat/completions");
    assert.equal(options.credentials,"omit");
    assert.equal(options.redirect,"error");
    assert.equal(options.headers.Authorization,"Bearer test-key");
    assert.doesNotMatch(options.body,/PRIVATE|student42|test-key|tools/);
    return Response.json({choices:[{message:{content:calls===1?"Look at index zero.":"<html>"}}]});
  };
  await assert.rejects(publicTopicHint(data));
  assert.equal(calls,0);
  setModelConfiguration({key:"test-key",router:"https://example.org/v1",model:"test"});
  assert.equal(calls,0);
  assert.equal(modelConfiguration().key,undefined);
  assert.equal(await publicTopicHint(data),"Look at index zero.");
  await assert.rejects(publicTopicHint(data),/invalid_hint/);
  await assert.rejects(publicTopicHint({...data,signal:AbortSignal.abort()}));
  assert.equal(calls,2);
});
