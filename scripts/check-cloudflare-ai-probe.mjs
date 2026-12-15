// Explicit owner-run test after exact candidate deployment. No secret logging.
import assert from "node:assert/strict";
import {MODELS,FIXTURES} from "../cloudflare-ai-probe.js";
const origin="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
const secret=process.env.AI_PROBE_SECRET;
assert.ok(secret&&secret.length>=32,"Set the same staging-only AI_PROBE_SECRET locally");
const sha=process.argv[2];assert.match(sha||"",/^[a-f0-9]{40}$/);
const marker=await fetch(origin+"/learnstep-release.json",{cache:"no-store",redirect:"error"});
assert.equal(marker.status,200);assert.equal((await marker.json()).commit,sha,"Wrong staging release; stop");
let incomplete=false;
outer: for(const role of Object.keys(MODELS))for(const fixture of Object.keys(FIXTURES)){
 const response=await fetch(origin+"/api/ai-probe/v1?role="+role+"&fixture="+fixture,{method:"POST",redirect:"error",headers:{"X-AI-Probe-Secret":secret},signal:AbortSignal.timeout(120000)});
 const body=await response.json();
 console.log(JSON.stringify({role,fixture,http:response.status,...body}));
 if(!response.ok){incomplete=true;if(response.status===429||response.status===404)break outer;continue;}
 if(body.assessment?.status!=="needs_manual_review")incomplete=true;
}

if(incomplete)process.exitCode=1;
