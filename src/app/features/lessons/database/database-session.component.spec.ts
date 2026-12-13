import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { LEARNER_STORAGE } from "../../../core/services/learner-storage.service";
import { DatabaseSessionComponent } from "./database-session.component";

describe("Database lesson sessions", () => {
  const values = new Map<string,string>();
  const key = "learnstep-db-visual-v1:default:database-001-lesson";
  beforeEach(() => {
    values.clear();
    TestBed.configureTestingModule({ imports:[DatabaseSessionComponent], providers:[
      {provide:LEARNER_STORAGE,useValue:{
        getItem:(name:string) => values.get(name) ?? null,
        setItem:(name:string,value:string) => values.set(name,value)
      }}
    ] });
  });

  async function load() {
    const fixture = TestBed.createComponent(DatabaseSessionComponent);
    fixture.componentRef.setInput("order",0);
    fixture.componentRef.setInput("lesson",{id:"database-001-lesson",legacyId:"database:0",title:"",steps:[]});
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it("rejects a wrong option and restores a verified answer under the legacy key",async () => {
    const first = await load();
    const db = first.componentInstance;
    expect(first.nativeElement.querySelectorAll(".choice").length).toBeGreaterThan(1);
    await db.check(1);
    expect(db.done).toBe(false);
    expect(values.has("learnstep-stars-v1:default")).toBe(false);
    await db.check(0);
    expect(db.done).toBe(true);
    expect(JSON.parse(values.get("learnstep-stars-v1:default")!)).toEqual([JSON.stringify(["attempt","database","database:0","visual-decision"])]);
    expect(JSON.parse(values.get("learnstep-weekly-v1:default")!).map((item:{passed:boolean})=>item.passed)).toEqual([false,true]);
    expect(JSON.parse(values.get(key)!).answers.decision.state).toBe("correct");
    first.destroy();
    expect((await load()).componentInstance.done).toBe(true);
  });

  it("never replaces unreadable records",async () => {
    values.set(key,"{");
    const db = (await load()).componentInstance;
    await db.check(0);
    expect(db.storageError()).toBe(true);
    expect(values.get(key)).toBe("{");
  });

  it("does not overwrite another tab's session",async () => {
    const db = (await load()).componentInstance;
    values.set(key,'{"revision":1,"answers":{}}');
    await db.check(0);
    expect(db.storageError()).toBe(true);
    expect(values.get(key)).toBe('{"revision":1,"answers":{}}');
  });

  it("preserves unrecognized fields on updates",async () => {
    values.set(key,'{"revision":1,"meta":2,"answers":{"decision":{"future":4},"other":{"x":1}}}');
    const db = (await load()).componentInstance;
    await db.check(0);
    expect(JSON.parse(values.get(key)!)).toMatchObject({meta:2,answers:{decision:{future:4},other:{x:1}}});
  });
});
