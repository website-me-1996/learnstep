import { TestBed } from "@angular/core/testing";
import { afterEach, expect, it, vi } from "vitest";
import { LocalTutorService, weeklyInput } from "./local-tutor.service";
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
  for (const [choice,stale] of [[1,false],[8,false],[2,true]] as const) {
    let active=true;
    const count=worker.postMessage.mock.calls.length;
    const selected=tutor.choose(coach,()=>active);
    await vi.waitFor(()=>expect(worker.postMessage.mock.calls.length).toBe(count+1));
    active=!stale;
    worker.reply({id:worker.postMessage.mock.calls[count][0].id,choice});
    expect(await selected).toEqual(stale || choice===8 ? null : coach.plan[choice]);
  }
});

it("cancels pending staging runtime registration before creating a worker",async()=>{
  vi.stubGlobal("Worker",TestWorker);
  vi.stubGlobal("location",{origin:"https://learnstep-staging.ahmed-esssam-ashour.workers.dev"});
  let registered!:()=>void;
  const registration=new Promise<void>(resolve=>{registered=resolve;});
  const register=vi.fn(()=>registration);
  vi.stubGlobal("navigator",{onLine:true,serviceWorker:{register,ready:Promise.resolve({}),controller:{}}});
  const tutor=TestBed.inject(LocalTutorService);
  tutor.select("balanced");
  tutor.toggle(true);
  expect(tutor.status().state).toBe("loading");
  expect(register).toHaveBeenCalledOnce();
  expect(TestWorker.latest).toBeUndefined();
  tutor.select("light");
  registered();
  await registration;
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(TestWorker.latest).toBeUndefined();
  expect(tutor.status()).toMatchObject({profile:"light",enabled:false,state:"off"});
  tutor.toggle(true);
  await vi.waitFor(()=>expect(TestWorker.latest?.postMessage).toHaveBeenCalledWith(expect.objectContaining({profile:"light"})));
  const worker=TestWorker.latest!;
  worker.reply({id:worker.postMessage.mock.calls[0][0].id,choice:null});
  await vi.waitFor(()=>expect(tutor.status().state).toBe("ready"));
});
