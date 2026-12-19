import { TestBed } from "@angular/core/testing";
import { it, expect, vi } from "vitest";
import { LinkedProgressService } from "./linked-progress.service";
import { LEARNER_STORAGE } from "../../core/services/learner-storage.service";
import { ProgressSyncService } from "../../core/services/progress-sync.service";
import { AngularWorkspaceStorageService } from "../../core/services/angular-workspace-storage.service";
import type { ProgressSyncPayload } from "../../shared/models/progress-sync";

function setup(){
  const records=new Map<string,string>();
  const storage={
    getItem:(key:string)=>records.get(key)??null,
    setItem:(key:string,value:string)=>records.set(key,value),
    removeItem:(key:string)=>records.delete(key)
  };
  let workspace={version:1,learnerId:"default",progress:{completed:["intro"],mode:"project"},
    workspaces:{project:{"app.ts":"local code"}}};
  const db={
    read:async()=>({ok:true,value:workspace}),
    write:async(_:string,next:typeof workspace)=>{workspace=next;return {ok:true};}
  };
  const sync=vi.fn(async(local:ProgressSyncPayload)=>({
    savedAt:123456789,
    progress:{...local,state:{lessons:11},angular:{completed:["intro","routing"],lessonIndex:3}}
  }));
  const api={createLinkCode:()=>"LS1-"+"A".repeat(43),createSession:async()=>({sync})};
  TestBed.configureTestingModule({providers:[LinkedProgressService,
    {provide:LEARNER_STORAGE,useValue:storage},
    {provide:ProgressSyncService,useValue:api},
    {provide:AngularWorkspaceStorageService,useValue:db}
  ]});
  return {service:TestBed.inject(LinkedProgressService),records,sync,db,storage};
}

it("syncs completion only and keeps local drafts and workspace files",async()=>{
  const {service,records,sync,db}=setup();
  records.set("steplearn-csharp-v1:default",JSON.stringify({version:1,lessons:{
    hello:{revision:1,completed:true,drafts:{edit:"private draft"}}
  }}));
  const link=await service.sync("create","",()=>true);
  const payload=JSON.stringify(sync.mock.calls[0][0]);
  expect(payload).not.toContain("private draft");
  expect(payload).not.toContain("local code");
  expect((await db.read()).value).toMatchObject({
    progress:{completed:["intro","routing"],mode:"project"},
    workspaces:{project:{"app.ts":"local code"}}
  });
  service.unlink(link.code!);
  expect(service.link().code).toBeNull();
  expect(records.get("steplearn-csharp-v1:default")).toContain("private draft");
  expect(JSON.parse(records.get("khotwa-v1")!).lessons).toBe(11);
});

it("does not send unreadable records or apply after the active profile changes",async()=>{
  const {service,records,sync}=setup();
  records.set("khotwa-v1","{");
  await expect(service.sync("create","",()=>true)).rejects.toThrow();
  expect(sync).not.toHaveBeenCalled();
  records.clear();
  sync.mockImplementationOnce(async local=>{
    records.set("khotwa-learners-v1",JSON.stringify({profiles:[{id:"learner-abc",name:"Other"}]}));
    records.set("khotwa-active-learner-v1","learner-abc");
    return {savedAt:123,progress:{...local,state:{lessons:11},angular:{completed:[],lessonIndex:3}}};
  });
  await expect(service.sync("create","",()=>true)).rejects.toThrow();
  expect(records.has("learnstep-sync-code-v1:default")).toBe(false);
  expect(records.has("khotwa-v1")).toBe(false);
});

it("rolls back localStorage changes on quota failure and keeps the link for retry",async()=>{
  const {service,records,storage}=setup();
  records.set("khotwa-v1",'{"lessons":2}');
  const write=storage.setItem;
  storage.setItem=(key,value)=>{
    if(key==="khotwa-growth-v1") throw new Error("quota");
    return write(key,value);
  };
  await expect(service.sync("create","",()=>true)).rejects.toThrow("device_storage");
  expect(records.get("khotwa-v1")).toBe('{"lessons":2}');
  expect(service.link().code).toBeTruthy();
  expect(service.link().time).toBeNull();
});

it("requires explicit opt-in, skips inactive views, and forgets opt-in on unlink",async()=>{
  const {service,sync,records}=setup();
  const {code}=await service.sync("create","",()=>true);
  expect(await service.background(()=>true)).toBe(false);
  service.setAutomatic(true,code!);
  records.delete("learnstep-sync-time-v1:default");
  expect(await service.background(()=>false)).toBe(false);
  expect(sync).toHaveBeenCalledTimes(1);
  expect(await service.background(()=>true)).toBe(true);
  expect(sync).toHaveBeenCalledTimes(2);
  service.unlink(code!);
  expect(service.automatic()).toBe(false);
  expect(await service.background(()=>true)).toBe(false);
});

it("prevents concurrent automatic and manual transfers and respects the cooldown",async()=>{
  const {service,records,sync}=setup();
  const {code}=await service.sync("create","",()=>true);
  service.setAutomatic(true,code!);
  records.set("learnstep-sync-time-v1:default",String(Date.now()));
  expect(await service.background(()=>true)).toBe(false);
  records.delete("learnstep-sync-time-v1:default");
  const pending=service.background(()=>true);
  expect(await service.background(()=>true)).toBe(false);
  await expect(service.sync("now",code!,()=>true)).rejects.toThrow("changed");
  expect(await pending).toBe(true);
  expect(await service.background(()=>true)).toBe(false);
  expect(sync).toHaveBeenCalledTimes(2);
});

it("syncs adaptive trials across devices, rejects malformed adaptive JSON, and rolls back on failure",async()=>{
  const {service,records,sync,storage}=setup();
  const now=Date.now();
  const localTrial={topic:"signal",method:"visual" as const,ok:true,at:now-60_000,seed:17};
  const remoteTrial={topic:"flexgrid",method:"steps" as const,ok:true,at:now-30_000,seed:42};
  records.set("learnstep-adaptive-v1:default",JSON.stringify([localTrial]));
  sync.mockImplementationOnce(async local=>({
    savedAt:123456789,
    progress:{...local,state:{lessons:11},angular:{completed:[],lessonIndex:0},adaptive:[...(local.adaptive??[]),remoteTrial]}
  }));
  await service.sync("create","",()=>true);
  expect(sync.mock.calls[0][0].adaptive).toEqual([localTrial]);
  expect(JSON.parse(records.get("learnstep-adaptive-v1:default")!)).toEqual([localTrial,remoteTrial]);

  records.set("learnstep-adaptive-v1:default","{bad");
  const code=service.link().code!;
  await expect(service.sync("now",code,()=>true)).rejects.toThrow();
  expect(sync).toHaveBeenCalledTimes(1);

  records.set("learnstep-adaptive-v1:default",JSON.stringify([localTrial]));
  const newerTrial={topic:"box",method:"visual" as const,ok:false,at:now-10_000,seed:99};
  sync.mockImplementationOnce(async local=>({
    savedAt:123456790,
    progress:{...local,state:{lessons:11},angular:{completed:[],lessonIndex:0},adaptive:[...(local.adaptive??[]),newerTrial]}
  }));
  const write=storage.setItem;
  storage.setItem=(key,value)=>{
    if(key==="learnstep-adaptive-v1:default") throw new Error("quota");
    return write(key,value);
  };
  await expect(service.sync("now",code,()=>true)).rejects.toThrow("device_storage");
  expect(JSON.parse(records.get("learnstep-adaptive-v1:default")!)).toEqual([localTrial]);
});
