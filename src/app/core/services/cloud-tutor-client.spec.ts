import {afterEach,expect,it,vi} from "vitest";
import {WeeklyAnalyticsService} from "./weekly-analytics.service";
import {CLOUD_TUTOR_ORIGIN,buildCloudWeeklyRequest,cloudTutorRequest,parseCloudTutorStatus,parseCloudReview} from "./cloud-tutor-client";
const account="A".repeat(43);
const evidence=()=>buildCloudWeeklyRequest(new WeeklyAnalyticsService().read([1,2,3,4].map(i=>({kind:"attempt",at:Date.now()-i*60000,track:"html",lessonId:"private-lesson",stepId:"private-step-"+i,passed:false,error:"syntax",concept:"private-concept"})))!.summary)!;
afterEach(()=>vi.unstubAllGlobals());
function setup(){
 vi.stubGlobal("location",new URL(CLOUD_TUTOR_ORIGIN+"/progress"));
 vi.stubGlobal("navigator",{onLine:true});
 const fetcher=vi.fn(async (_url:string,_init:RequestInit)=>Response.json({ok:true}));
 vi.stubGlobal("fetch",fetcher);
 return fetcher;
}
it("whitelists aggregate evidence only and rejects insufficient data",()=>{
 const e=evidence();expect(e).not.toBeNull();expect(JSON.stringify(e)).not.toContain("private");
 expect(e).toMatchObject({purpose:"weekly",track:"html",family:"syntax",tasks:4});
 expect(buildCloudWeeklyRequest(null)).toBeNull();
});
it("uses explicit same-origin actions, separate consent and no evidence in status or consent",async()=>{
 const fetcher=setup(),signal=new AbortController().signal,e=evidence();
 await cloudTutorRequest(account,"status",signal);
 await cloudTutorRequest(account,"accept",signal);
 await cloudTutorRequest(account,"weekly",signal,{...e,code:"private",account} as typeof e);
 await cloudTutorRequest(account,"revoke",signal);
 expect(fetcher.mock.calls.map(([url,init])=>[url,init.method])).toEqual([
 ["/api/cloud-tutor/v1/status","GET"],["/api/cloud-tutor/v1/consent","POST"],["/api/cloud-tutor/v1/weekly","POST"],["/api/cloud-tutor/v1/consent","DELETE"]]);
 expect(fetcher.mock.calls[0][1].body).toBeUndefined();
 expect(JSON.parse(String(fetcher.mock.calls[1][1].body))).toEqual({version:"weekly-aggregates-v1",accept:true});
 expect(JSON.parse(String(fetcher.mock.calls[2][1].body))).toEqual(e);
 expect(fetcher.mock.calls[3][1].body).toBeUndefined();
 for(const [,init] of fetcher.mock.calls)expect(init).toMatchObject({credentials:"same-origin",cache:"no-store",redirect:"error",signal});
});
it("fails closed outside staging, offline, invalid session, aborted and invalid payload",async()=>{
 const fetcher=setup(),signal=new AbortController().signal;
 await expect(cloudTutorRequest("bad","status",signal)).rejects.toMatchObject({status:0});
 await expect(cloudTutorRequest(account,"weekly",signal)).rejects.toMatchObject({status:400});
 vi.stubGlobal("navigator",{onLine:false});
 await expect(cloudTutorRequest(account,"status",signal)).rejects.toMatchObject({status:0});
 vi.stubGlobal("navigator",{onLine:true});vi.stubGlobal("location",new URL("https://learn-step.dev/progress"));
 await expect(cloudTutorRequest(account,"status",signal)).rejects.toMatchObject({status:0});
 vi.stubGlobal("location",new URL(CLOUD_TUTOR_ORIGIN));const abort=new AbortController();abort.abort();
 await expect(cloudTutorRequest(account,"status",abort.signal)).rejects.toMatchObject({status:0});
 expect(fetcher).not.toHaveBeenCalled();
});
it("does not retry quota failures or accept untrusted response IDs",async()=>{
 const fetcher=setup();fetcher.mockImplementation(async()=>Response.json({error:"quota_exhausted"},{status:429}));
 await expect(cloudTutorRequest(account,"weekly",new AbortController().signal,evidence())).rejects.toMatchObject({status:429});
 expect(fetcher).toHaveBeenCalledTimes(1);
 expect(parseCloudReview({source:"trusted_evidence",workoutId:"scope-boxes",review:"agreed"},"scope-boxes")).toBe("agreed");
 expect(parseCloudReview({source:"trusted_evidence",workoutId:"scope-check",review:"agreed"},"scope-boxes")).toBeNull();
 expect(parseCloudReview({source:"model",workoutId:"scope-boxes",review:"agreed"},"scope-boxes")).toBeNull();
 expect(parseCloudTutorStatus({enabled:true,consent:true,consentVersion:"old"})).toBeNull();
});
