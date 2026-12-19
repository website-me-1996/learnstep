import { TestBed } from "@angular/core/testing";
import { afterEach, expect, it, vi } from "vitest";
import { LocalTutorService, weeklyInput, trustedWeeklyPlan } from "./local-tutor.service";
import { WeeklyAnalyticsService } from "./weekly-analytics.service";

class TestWorker {
  static latest: TestWorker | undefined;
  onmessage?: (event: {data:object}) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() { TestWorker.latest = this; }
  reply(data:object) { this.onmessage?.({data}); }
}

function summary() {
  const now = Date.now();
  return new WeeklyAnalyticsService().read([1,2,3,4].map(i=>({
    kind:"attempt", at:now-i*60000, track:"html", lessonId:"private-lesson",
    stepId:"private-step-"+i, passed:false, error:"syntax", concept:"private-note"
  })), now)!.summary;
}

afterEach(() => {
  TestBed.inject(LocalTutorService).toggle(false);
  vi.unstubAllGlobals();
  TestWorker.latest=undefined;
});

it("uses a bounded plan without learner identifiers or excerpts",()=>{
  const coach = summary();
  const input = weeklyInput(coach);
  expect(input?.options).toHaveLength(3);
  expect(JSON.stringify(input)).not.toContain("private-");
  expect(weeklyInput({...coach,plan:[]})).toBeNull();
  expect(weeklyInput({...coach,enough:false})).toBeNull();
  expect(input?.evidence).toMatchObject({firstPass:coach.firstPass,passedTasks:coach.passedTasks,predictions:coach.predictions,correctPredictions:coach.correctPredictions});
});

it("does not start downloads on selection and terminates an active download",()=>{
  vi.stubGlobal("Worker", TestWorker);
  const tutor = TestBed.inject(LocalTutorService);
  tutor.select("balanced");
  expect(tutor.status()).toMatchObject({profile:"balanced",enabled:false,state:"off"});
  expect(TestWorker.latest).toBeUndefined();
  tutor.toggle(true);
  const worker = TestWorker.latest!;
  expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({profile:"balanced"}));
  worker.reply({progress:48});
  expect(tutor.status().percent).toBe(48);
  tutor.select("light");
  expect(worker.terminate).toHaveBeenCalledOnce();
  worker.reply({progress:95});
  expect(tutor.status()).toMatchObject({state:"off",profile:"light"});
});

it("uses only a valid local choice for the active profile",async()=>{
  vi.stubGlobal("Worker",TestWorker);
  const tutor=TestBed.inject(LocalTutorService);
  const coach=summary();
  expect(await tutor.choose(coach,()=>true)).toBeNull();
  tutor.toggle(true);
  const worker=TestWorker.latest!;
  worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
  await vi.waitFor(()=>expect(tutor.status().state).toBe("ready"));
  const trusted=trustedWeeklyPlan(coach)!;
  expect(trusted).not.toBeNull();
  const index=coach.plan.findIndex(p=>p.id===trusted.id);
  const other=(index+1)%3;
  for (const [choice,stale] of [[index,false],[other,false],[8,false],[index,true]] as const) {
    let active=true;
    const count=worker.postMessage.mock.calls.length;
    const selected=tutor.choose(coach,()=>active);
    await vi.waitFor(()=>expect(worker.postMessage.mock.calls.length).toBe(count+1));
    active=!stale;
    worker.reply({id:worker.postMessage.mock.calls[count][0].id,choice});
    expect(await selected).toEqual(stale || choice!==index ? null : trusted);
  }
});

it("cancels pending staging runtime registration before creating a worker",async()=>{
  vi.stubGlobal("Worker",TestWorker);
  // Preserve full Location semantics used by the Angular/Vitest worker URL.
  vi.stubGlobal("location",new URL("https://learnstep-staging.ahmed-esssam-ashour.workers.dev/settings"));
  let registered!:()=>void;
  const registration=new Promise<void>(resolve=>{registered=resolve;});
  const register=vi.fn(()=>registration);
  const serviceWorker={register,ready:Promise.resolve({}),controller:{}};
  vi.stubGlobal("navigator",{onLine:true,serviceWorker});
  const tutor=TestBed.inject(LocalTutorService);
  tutor.select("balanced");
  tutor.toggle(true);
  expect(tutor.status().state).toBe("loading");
  expect(register).toHaveBeenCalledOnce();
  expect(TestWorker.latest).toBeUndefined();
  tutor.select("light");
  expect(tutor.status()).toMatchObject({profile:"light",enabled:false,state:"off"});
  // Re-enable while the original registration is still pending. It must be
  // shared, and only the new generation may create a model worker.
  tutor.toggle(true);
  expect(register).toHaveBeenCalledOnce();
  expect(TestWorker.latest).toBeUndefined();
  registered();
  await registration;
  await vi.waitFor(()=>{
    expect(tutor.status().state).not.toBe("failed");
    expect(TestWorker.latest).toBeDefined();
    expect(TestWorker.latest!.postMessage).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({profile:"light"}));
  },{timeout:3000});
  const worker=TestWorker.latest!;
  worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
  await vi.waitFor(()=>expect(tutor.status().state).toBe("ready"));
  expect(worker.terminate).not.toHaveBeenCalled();
});

it("requests generation, exposes partial selection and rejects stale wording",async()=>{
 vi.stubGlobal("Worker",TestWorker);
 const tutor=TestBed.inject(LocalTutorService);tutor.toggle(true);
 const worker=TestWorker.latest!;worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
 await vi.waitFor(()=>expect(tutor.status().state).toBe("ready"));
 const chosen=vi.fn();let active=true;
 const input={language:"en" as const,options:["Check the price field","Inspect price declaration","Review price type"]};
 const pending=tutor.composeHint(input,()=>active,chosen);
 await vi.waitFor(()=>expect(worker.postMessage.mock.calls.length).toBe(2));
 const req=worker.postMessage.mock.calls[1][0];expect(req.compose).toBe(true);
 worker.reply({id:req.id,choice:0,partial:true});expect(chosen).toHaveBeenCalledWith(0);
 worker.reply({id:req.id,choice:0,text:"Check the price field before continuing."});
 expect(await pending).toMatchObject({choice:0,text:"Check the price field before continuing."});
 const next=tutor.composeHint(input,()=>active,chosen);
 await vi.waitFor(()=>expect(worker.postMessage.mock.calls.length).toBe(3));
 active=false;worker.reply({id:worker.postMessage.mock.calls[2][0].id,choice:0,text:"Check the price field again."});
 expect(await next).toBeNull();
});
it("retries a failed worker only on an explicit hint request",async()=>{
 vi.stubGlobal("Worker",TestWorker);
 const tutor=TestBed.inject(LocalTutorService);tutor.toggle(true);
 const broken=TestWorker.latest!;broken.reply({id:broken.postMessage.mock.calls[0][0].id,failed:true});
 await vi.waitFor(()=>expect(tutor.status().state).toBe("failed"));
 expect(await tutor.pick({options:["a","b","c"]},()=>true)).toBeNull();
 const pending=tutor.composeHint({language:"en",options:["Check price","Check type","Check field"]},()=>true,()=>{});
 await vi.waitFor(()=>expect(TestWorker.latest).not.toBe(broken));
 const worker=TestWorker.latest!;worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
 await vi.waitFor(()=>expect(worker.postMessage.mock.calls.length).toBe(2));
 worker.reply({id:worker.postMessage.mock.calls[1][0].id,choice:0});
 expect(await pending).toMatchObject({choice:0,text:null});
});

it("retains the advanced listing but cannot select, download or route it",async()=>{
 vi.stubGlobal("location",new URL("http://localhost:4200/settings"));
 vi.stubGlobal("Worker",TestWorker);
 const tutor=TestBed.inject(LocalTutorService);
 tutor.select("light");
 expect(tutor.availableProfiles).toContain("advanced");
 expect(tutor.advancedAvailable).toBe(false);
 tutor.select("advanced");
 expect(tutor.status()).toMatchObject({profile:"light",enabled:false,state:"off"});
 expect(tutor.unsaved()).toBe(false);
 expect(TestWorker.latest).toBeUndefined();
 expect(await tutor.pick({options:["a","b","c"]},()=>true)).toBeNull();
});

it("keeps evidence-based recommendation independent of order and model availability",()=>{
 const coach=summary(),selected=trustedWeeklyPlan(coach);
 expect(selected).not.toBeNull();
 expect(trustedWeeklyPlan({...coach,plan:[...coach.plan].reverse()})?.id).toBe(selected?.id);
 expect(trustedWeeklyPlan({...coach,enough:false})).toBeNull();
 expect(trustedWeeklyPlan({...coach,plan:coach.plan.map(p=>({...p,id:undefined}))})).toBeNull();
});

it("releases an idle runtime without disabling the selected model or discarding its download marker",async()=>{
 vi.stubGlobal("Worker",TestWorker);
 const tutor=TestBed.inject(LocalTutorService);tutor.select("light");
 vi.useFakeTimers();
 try{
  tutor.toggle(true);
  const worker=TestWorker.latest!;
  worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
  await vi.advanceTimersByTimeAsync(0);
  expect(tutor.status()).toMatchObject({state:"ready",enabled:true,downloaded:true});
  await vi.advanceTimersByTimeAsync(299999);
  expect(worker.terminate).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(tutor.status()).toMatchObject({state:"standby",enabled:true,downloaded:true});
  expect(localStorage.getItem("learnstep-local-tutor")).toBe("on");
  const pending=tutor.pick({options:["a","b","c"]},()=>true);
  await vi.advanceTimersByTimeAsync(0);
  const next=TestWorker.latest!;expect(next).not.toBe(worker);
  next.reply({id:next.postMessage.mock.calls[0][0].id,choice:null});
  await vi.advanceTimersByTimeAsync(0);
  next.reply({id:next.postMessage.mock.calls[1][0].id,choice:1});
  expect(await pending).toBe(1);
 }finally{tutor.toggle(false);vi.useRealTimers();}
});
it("terminates stale ranking work without treating navigation as model failure",async()=>{
 vi.stubGlobal("Worker",TestWorker);
 const tutor=TestBed.inject(LocalTutorService);tutor.select("light");
 vi.useFakeTimers();
 try{
  tutor.toggle(true);const worker=TestWorker.latest!;
  worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
  await vi.advanceTimersByTimeAsync(0);
  let current=true;const pending=tutor.pick({options:["a","b","c"]},()=>current);
  await vi.advanceTimersByTimeAsync(0);
  expect(worker.postMessage.mock.calls).toHaveLength(2);
  current=false;await vi.advanceTimersByTimeAsync(350);
  expect(await pending).toBeNull();
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(tutor.status()).toMatchObject({state:"standby",enabled:true,downloaded:true});
  worker.reply({id:worker.postMessage.mock.calls[1][0].id,choice:0});
  expect(tutor.status().state).toBe("standby");
 }finally{tutor.toggle(false);vi.useRealTimers();}
});

it.each(["light","balanced"])("ranks checked Arabic hints without extra wording for %s",async profile=>{
  vi.stubGlobal("Worker",TestWorker);
  const tutor=TestBed.inject(LocalTutorService);
  tutor.select(profile);
  tutor.toggle(true);
  const worker=TestWorker.latest!;
  worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
  await vi.waitFor(()=>expect(tutor.status().state).toBe("ready"));
  const chosen=vi.fn();
  const input={language:"ar" as const,options:["راجع الاسم","راجع نوع الحقل","راجع مكان التعريف"]};
  const pending=tutor.composeHint(input,()=>true,chosen);
  await vi.waitFor(()=>expect(worker.postMessage.mock.calls.length).toBe(2));
  const req=worker.postMessage.mock.calls[1][0];
  expect(req.compose).toBeUndefined();
  worker.reply({id:req.id,choice:1});
  expect(await pending).toEqual({choice:1,text:null,profile});
  expect(chosen).toHaveBeenCalledExactlyOnceWith(1);
});
