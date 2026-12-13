import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { LEARNER_STORAGE } from "./learner-storage.service";
import { LearnerActivityService, localDay, Topic } from "./learner-activity.service";

describe("Learner activity writes", () => {
  const topic: Topic = { track: "js", index: 5, title: "المصفوفات" };
  const key = "khotwa-growth-v1";
  const state = "khotwa-v1";
  const profile = "khotwa-profile-card-v1";
  const values = new Map<string,string>();
  const read = (k = key) => JSON.parse(values.get(k)!);
  let service: LearnerActivityService;
  let fail: string;
  const finish = () => service.finish("default",localDay(),topic,"task","Task",true);
  const add = (text: string) => service.idea("default",{ add: text, topic });
  beforeEach(() => {
    values.clear();
    fail = "";
    TestBed.configureTestingModule({ providers: [{ provide: LEARNER_STORAGE, useValue: {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (k === fail) throw new DOMException("full","QuotaExceededError");
        values.set(k,v);
      },
      removeItem: (k: string) => values.delete(k)
    } }] });
    service = TestBed.inject(LearnerActivityService);
  });

  it("saves ideas without overwriting a newer edit or marking a lesson complete",async()=>{
    await add("Button");
    const id=read().ideaQueue[0].id;
    expect(await service.saveIdeaCode("default",id,"","alert(1)")).toBe("saved");
    expect(await service.saveIdeaCode("default",id,"","outdated")).toBe("failed");
    expect(read().ideaQueue[0]).toMatchObject({starterCode:"alert(1)",tried:false});
    expect(values.has(state)).toBe(false);
  });

  it("completes once per local day and preserves unknown fields", async () => {
    values.set(key, JSON.stringify({ projectData: { todos: ["old"], custom: 1 }, drafts: { x: "private" } }));
    values.set(state, '{"progress":99,"level":9}');
    expect(await finish()).toBe("saved");
    expect(await finish()).toBe("duplicate");
    expect(read()).toMatchObject({ daily:{completed:true,day:localDay()},projectData:{todos:["old","task"],custom:1},drafts:{x:"private"} });
    expect(read().projectParts).toHaveLength(1);
    expect(read(state)).toEqual({progress:100,level:9});
  });

  it("writes CSS color only with a valid changed selection", async () => {
    values.set(profile,'{"name":"Ada","color":"forest"}');
    const color = (v: string) => service.finish("default",localDay(),{ ...topic, track:"css" },v,"Card",true);
    expect(await color("forest")).toBe("failed");
    expect(await color("ocean")).toBe("saved");
    expect(read(profile)).toEqual({name:"Ada",color:"ocean"});
  });

  it("rolls back earlier records on quota failure", async () => {
    values.set(key,'{ "drafts": {} }');
    fail = profile;
    expect(await service.finish("default",localDay(),{...topic, track:"css"},"plum","Card",true)).toBe("failed");
    expect([...values]).toEqual([[key,'{ "drafts": {} }']]);
  });

  it("rejects malformed records, blank answers and expired challenges", async () => {
    expect(await add(" ")).toBe("failed");
    expect(await service.finish("default","2000-01-01",topic,"test","test",true)).toBe("failed");
    values.set(key,"{");
    expect(await finish()).toBe("failed");
    expect(values.get(key)).toBe("{");
  });

  it("isolates profiles and refuses a stale form", async () => {
    values.set("khotwa-learners-v1",'{"profiles":[{"id":"learner-a","name":"A"}]}');
    values.set("khotwa-active-learner-v1","learner-a");
    expect(await finish()).toBe("stale");
    expect(await service.idea("learner-a",{add:"hello",topic})).toBe("saved");
    expect(read("khotwa-learner:learner-a:growth").ideaQueue[0].text).toBe("hello");
    expect(values.has(key)).toBe(false);
  });

  it("deduplicates pending ideas, marks tried and removes only the requested item", async () => {
    expect(await add(" one ")).toBe("saved");
    expect(await add("one")).toBe("duplicate");
    const id = read().ideaQueue[0].id;
    expect(await service.idea("default",{id,mode:"tried"})).toBe("saved");
    expect(await add("one")).toBe("saved");
    expect(await service.idea("default",{id,mode:"remove"})).toBe("saved");
    expect(read().ideaQueue).toHaveLength(1);
    expect(read().ideaQueue[0]).toMatchObject({tried:false,topicIndex:5,course:"js"});
  });

  it("bounds new ideas and maintains local date keys", async () => {
    for (let i=0;i<13;i++) await add(String.fromCharCode(65+i).repeat(200));
    expect(read().ideaQueue).toHaveLength(12);
    expect(read().ideaQueue[0].text).toBe("B".repeat(160));
    expect(localDay(new Date(2026,0,1,0,1))).toBe("2026-01-01");
  });
  it("saves legacy draft and base, preserving other lessons and refusing stale writes",async () => {
    values.set(key,'{"drafts":{"css:1":"old"},"unknown":4}');
    expect(await service.saveDraft("default","html:0","base",undefined,"first")).toBe("saved");
    expect(await service.saveDraft("default","html:0","base",undefined,"stale")).toBe("failed");
    expect(await service.saveDraft("default","html:0","changed","first","overwrite")).toBe("failed");
    expect(read()).toEqual({drafts:{"css:1":"old","html:0":"first"},baseCodes:{"html:0":"base"},unknown:4});
  });

  it("refuses invalid lesson keys and oversized writes",async () => {
    expect(await service.saveDraft("default","angular:0","",undefined,"code")).toBe("failed");
    expect(await service.saveDraft("default","js:0","",undefined,"a".repeat(30001))).toBe("failed");
    expect(values.size).toBe(0);
  });
  const webLesson = {
    id:"html-01",legacyId:"html:0",title:"Heading",code:"hello",detailCount:2,
    steps:[0,1,2].map(i=>({id:String(i),title:"change",instruction:"edit",objective:"test"})),
    bugRepair:{question:"?",options:["yes","no"],correctOptionIndex:0,brokenCode:"bad",fixedCode:"fixed",explanation:"why"}
  };
  it("guards the exercise sequence and credits completion once",async()=>{
    const advance=(index:number,code:string)=>service.advanceWeb("default",webLesson,index,values.has(key)?read().drafts["html:0"]:undefined,code);
    expect(await advance(6,"skip")).toBe("failed");
    for (const [i,code] of ["one","two","three","mine","mine","fixed","fixed"].entries()) {
      expect(await advance(i,code)).toBe("saved");
      if(i<6) expect(read().completed).toBeUndefined();
    }
    expect(await advance(6,"again")).toBe("duplicate");
    expect(read(state)).toMatchObject({lessons:1,fixes:1,examples:5,progress:2,course:"html",htmlLesson:0});
    expect(read().projectParts[0].code).toBe("mine");
    expect(read().lessonFlow["html:0"]).toEqual({current:9,unlocked:9});
  });
  it("keeps existing completion aliases and restores both keys on failure",async()=>{
    values.set(key,'{"completed":["html-1"]}');
    expect(await service.advanceWeb("default",webLesson,0,undefined,"one")).toBe("duplicate");
    values.set(key,'{"other":true}');
    fail=state;
    expect(await service.advanceWeb("default",webLesson,0,undefined,"one")).toBe("failed");
    expect(read()).toEqual({other:true});
    expect(values.has(state)).toBe(false);
  });

  it("requires every prerequisite and preserves other growth and nested fields", async () => {
    const pageSection = {title: "Old", version: 9};
    const record = {completed: ["html:2"], projectData: {pageSection, other: 4}, journal: ["keep"]};
    const save = () => service.editProject("default", pageSection, {key:"pageSection", title:"New", description:"Bio"});
    values.set(key, JSON.stringify(record));
    expect(await save()).toBe("failed");
    expect(read()).toEqual(record);
    record.completed.push("html:3");
    values.set(key, JSON.stringify(record));
    expect(await save()).toBe("saved");
    expect(read()).toEqual({...record, projectData: {other: 4, pageSection: {title:"New",description:"Bio",version:9}}});
    expect(await save()).toBe("failed");
  });

  it("protects private notes against stale profiles, quota errors and concurrent edits", async () => {
    const record = {completed:["js:44","js:104","js:105","js:99"],projectData:{note:"old"}};
    values.set(key,JSON.stringify(record));
    const edit = {key:"note",text:"new"} as const;
    expect(await service.editProject("learner-x","old",edit)).toBe("stale");
    expect(await service.editProject("default","different",edit)).toBe("failed");
    fail=key;
    expect(await service.editProject("default","old",edit)).toBe("failed");
    expect(read()).toEqual(record);
    fail="";
    expect(await service.editProject("default","old",edit)).toBe("saved");
    expect(read().projectData.note).toBe("new");
  });

  it("keeps full or malformed task lists intact and removes by validated index", async () => {
    const save = (todos: unknown[]) => values.set(key,JSON.stringify({completed:["js:60","js:62","js:99","js:100"],projectData:{todos}}));
    for (const tasks of [[1], Array(60).fill("task")]) {
      save(tasks);
      expect(await service.editProject("default",tasks,{key:"todos",text:"new"})).toBe("failed");
      expect(read().projectData.todos).toEqual(tasks);
    }
    save(["a","b"]);
    expect(await service.editProject("default",["a","b"],{key:"todos",remove:0})).toBe("saved");
    expect(read().projectData.todos).toEqual(["b"]);
  });

  it("accepts only bounded gallery data and creates a matching project part", async () => {
    const photo = {id:"gallery-123",src:"data:image/jpeg;base64,AA",alt:"Alt",caption:"Title"};
    values.set(key,JSON.stringify({completed:["html:16","css:35"]}));
    for (const src of ["https://example.com",photo.src+"A".repeat(80000)]) {
      expect(await service.editProject("default",undefined,{key:"gallery",photo:{...photo,src}})).toBe("failed");
    }
    expect(await service.editProject("default",undefined,{key:"gallery",photo})).toBe("saved");
    expect(read().projectParts[0].id).toBe("project-gallery-123");
    expect(await service.editProject("default",[photo],{key:"gallery",remove:0})).toBe("saved");
    expect(read().projectData.gallery).toEqual([]);
  });

  it("saves and restores a lesson copy independently of progress and the original", async () => {
    const source = {id:"lesson-html:2",label:"HTML",code:"old",extra:10};
    const data = {completed:["html:2"],projectParts:[source],drafts:{"html:2":"draft"}};
    values.set(key,JSON.stringify(data));
    const change = {id:source.id,original:"old",previous:null,next:"new"};
    expect(await service.saveSnippet("default", change)).toBe("saved");
    expect(read().projectParts[0]).toEqual(source);
    expect(read().projectParts[1].code).toBe("new");
    expect(await service.saveSnippet("default", change)).toBe("failed");
    expect(await service.saveSnippet("default",{...change,previous:"new",next:"last"})).toBe("saved");
    expect(await service.saveSnippet("default",{...change,previous:"last",next:null})).toBe("saved");
    expect(read()).toEqual(data);
  });

  it("refuses ambiguous, stale, oversized and over-capacity revisions", async () => {
    const part = {id:"lesson-js:60",label:"Arrays",code:"old"};
    const change = {id:part.id,original:"old",previous:null,next:"new"};
    for (const parts of [[part,part],[part,...Array(599).fill({id:"other",label:"Other"})]]) {
      values.set(key,JSON.stringify({projectParts:parts}));
      expect(await service.saveSnippet("default", change)).toBe("failed");
      expect(read().projectParts).toEqual(parts);
    }
    values.set(key,JSON.stringify({projectParts:[part]}));
    expect(await service.saveSnippet("default",{...change,original:"different"})).toBe("failed");
    expect(await service.saveSnippet("default",{...change,next:"a".repeat(1201)})).toBe("failed");
    expect(await service.saveSnippet("learner-x",change)).toBe("stale");
    expect(read().projectParts).toEqual([part]);
  });
});
