import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { LEARNER_STORAGE, LearnerStorageService } from "./learner-storage.service";
import { ProfileManagerService } from "./profile-manager.service";

describe("Profile manager",()=>{
  const registry="khotwa-learners-v1";
  const data=new Map<string,string>();
  let refuse=false;
  let service:ProfileManagerService;
  beforeEach(()=>{
    data.clear();
    refuse=false;
    TestBed.configureTestingModule({providers:[{provide:LEARNER_STORAGE,useValue:{
      getItem:(key:string)=>data.get(key)??null,
      setItem:(key:string,value:string)=>{
        if(refuse && key==="khotwa-active-learner-v1") throw new Error("quota");
        data.set(key,value);
      },
      removeItem:(key:string)=>data.delete(key)
    }}]});
    service=TestBed.inject(ProfileManagerService);
  });
  it("isolates new profiles and restores the original learner's records",()=>{
    data.set("khotwa-growth-v1",'{"private":1}');
    data.set(registry,'{"profiles":[],"future":1}');
    expect(service.create("  Ada  ")).toBe("ok");
    expect(JSON.parse(data.get(registry)!).future).toBe(1);
    const reader=TestBed.inject(LearnerStorageService);
    expect(reader.read("growth")).toEqual({ok:true,value:null});
    expect(service.create("ada")).toBe("duplicate");
    expect(service.select("unknown")).toBe("invalid");
    expect(service.select("default")).toBe("ok");
    expect(reader.read("growth")).toEqual({ok:true,value:{private:1}});
  });
  it("preserves unreadable registries",()=>{
    data.set(registry,"{");
    expect(service.create("Test")).toBe("failed");
    expect(data.get(registry)).toBe("{");
  });
  it("undoes creation when selection cannot persist",()=>{
    refuse=true;
    expect(service.create("Test")).toBe("failed");
    expect(data.size).toBe(0);
  });
});
