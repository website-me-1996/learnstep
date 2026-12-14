import { applyProjectEdit, ProjectEdit, reviseSnippet, SnippetChange } from "../../shared/models/project-tools";
import { Injectable, inject } from "@angular/core";
import { lessonComplete, webPosition } from "../../shared/models/web-progress";
import { CourseLesson, CourseTrack } from "../../shared/models/curriculum";
import { LearnerStorageService, LEARNER_STORAGE } from "./learner-storage.service";

type Json = Record<string, unknown>;
type Key = "growth" | "state" | "profile";
type Edit = (get: (key: Key) => Json) => "save" | "duplicate";
export type ActivityResult = "saved" | "duplicate" | "failed" | "partial" | "stale";
export interface Topic { track: CourseTrack; index: number; title: string }
export const colors = ["forest", "ocean", "plum", "sunset"] as const;

export function localDay(now = new Date()): string {
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-");
}

function object(value: unknown): Json {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid record");
  return value as Json;
}

function list(value: unknown): Json[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("Invalid list");
  return value.map(object);
}

function mapField(raw:Json,key:string):Json {
  if (raw[key]===undefined) raw[key]={};
  return object(raw[key]);
}

function increment(state:Json,key:string,amount:number,max=Number.MAX_SAFE_INTEGER) {
  const old=state[key]===undefined ? 0 : state[key];
  if (typeof old!=="number" || !Number.isSafeInteger(old) || old<0) throw new Error("Invalid counter");
  state[key]=Math.min(max,old+amount);
}

function resumeLesson(state:Json,id:string) {
  const [track,index]=id.split(":");
  if (state["statsVersion"]!==2) {
    for (const [key,value] of Object.entries({lessons:4,examples:12,fixes:3,minutes:18,progress:26,project:34})) {
      if (state[key]===value) state[key]=0;
    }
    state["statsVersion"]=2;
  }
  state["course"]=track;
  state["resumeTrack"]=track;
  state[track+"Lesson"]=Number(index);
}

function finishLesson(growth:Json,state:Json,lesson:CourseLesson,code:string) {
  const id=lesson.legacyId!;
  const completed=growth["completed"]===undefined ? [] : growth["completed"];
  if (!Array.isArray(completed)) throw new Error("Invalid completion record");
  const parts=list(growth["projectParts"]);
  const track=id.split(":")[0];
  const partId="lesson-"+id;
  if (!parts.some(p=>p["id"]===partId)) {
    parts.push({id:partId,label:lesson.title,course:track,objective:lesson.whyUse || lesson.concept || lesson.title,code:code.slice(0,1200)});
  }
  growth["projectParts"]=parts;
  growth["completed"]=[...completed,id];
  mapField(growth,"stages")[id]=6;
  increment(state,"lessons",1);
  increment(state,"progress",2,100);
}

@Injectable({ providedIn: "root" })
export class LearnerActivityService {
  private readonly reader = inject(LearnerStorageService);
  private readonly storage = inject(LEARNER_STORAGE) as Storage | null;

  // Only load records touched by the edit. Never serialize the lossy display projection.
  private async edit(id: string, change: Edit): Promise<ActivityResult> {
    const run = (): ActivityResult => {
      const store = this.storage;
      const active = this.reader.activeProfile();
      if (!store || !active.ok) return "failed";
      if (active.value.profile.id !== id) return "stale";
      const records = new Map<string, { before: string | null; value: Json }>();
      const written: string[] = [];
      const get = (kind: Key) => {
        const key = active.value.keys[kind];
        const existing = records.get(key);
        if (existing) return existing.value;
        const before = store.getItem(key);
        const value = before === null ? {} : object(JSON.parse(before));
        records.set(key, { before, value });
        return value;
      };
      try {
        if (change(get) === "duplicate") return "duplicate";
        for (const [key, record] of records) {
          if (store.getItem(key) !== record.before) throw new Error("Stale data");
          store.setItem(key, JSON.stringify(record.value));
          written.push(key);
        }
      } catch {
        let partial = false;
        for (const key of written.reverse()) {
          const record = records.get(key)!;
          try {
            if (store.getItem(key) !== JSON.stringify(record.value)) { partial = true; continue; }
            if (record.before === null) store.removeItem(key);
            else store.setItem(key, record.before);
          } catch { partial = true; }
        }
        return partial ? "partial" : "failed";
      }
      window.dispatchEvent(new Event("steplearn:progress-saved"));
      return "saved";
    };
    try {
      return navigator.locks ? await navigator.locks.request("learnstep-activity-" + id, run) : run();
    } catch { return "failed"; }
  }

  saveSnippet(profile: string, change: SnippetChange) {
    return this.edit(profile, get => {
      reviseSnippet(get("growth"), change);
      return "save";
    });
  }

  editProject(profile: string, expected: unknown, edit: ProjectEdit) {
    return this.edit(profile, get => {
      applyProjectEdit(get("growth"), expected, edit);
      return "save";
    });
  }

  completeDatabase(profile:string, lesson:CourseLesson, revision:number, sceneIds:string[], snapshot:string) {
    return this.edit(profile,get=>{
      const id=lesson.legacyId!;
      if (!/^database:\d{1,3}$/.test(id) || !sceneIds.length) throw new Error("Invalid lesson");
      const growth=get("growth");
      if (lessonComplete(growth,id)) return "duplicate";
      const stored=this.storage?.getItem("learnstep-db-visual-v1:"+profile+":"+lesson.id);
      if (!stored || stored!==snapshot) throw new Error("Stale visual exercise");
      const session=object(JSON.parse(stored));
      const answers=object(session["answers"]);
      if (session["revision"]!==revision || sceneIds.some(key=>object(answers[key])["state"]!=="correct")) {
        throw new Error("Unverified scene");
      }
      const state=get("state");
      resumeLesson(state,id);
      const last=1+(lesson.detailCount ?? 0)+lesson.steps.length+3;
      const flow=mapField(growth,"lessonFlow");
      flow[id]={...(flow[id]===undefined ? {} : object(flow[id])),current:last,unlocked:last};
      const query=object(answers[sceneIds[sceneIds.length-1]])["draft"];
      finishLesson(growth,state,lesson,sceneIds.at(-1)==="write" && typeof query==="string" && query ? query : lesson.code ?? "");
      return "save";
    });
  }

  advanceWeb(profile:string,lesson:CourseLesson,index:number,previous:string|undefined,code:string) {
    return this.edit(profile,get=>{
      const id=lesson.legacyId!;
      if (!/^(html|css|js):\d{1,3}$/.test(id) || !lesson.bugRepair || !lesson.code || code.length>30000) throw new Error("Invalid lesson");
      const growth=get("growth");
      const position=webPosition(growth,lesson);
      if (position.phase==="complete") return "duplicate";
      if (position.index!==index) throw new Error("Stale step");
      const [track] = id.split(":");
      const drafts=mapField(growth,"drafts");
      const bases=mapField(growth,"baseCodes");
      if (drafts[id]!==previous || (bases[id]!==undefined && bases[id]!==lesson.code)) throw new Error("Stale draft");
      const state=get("state");
      resumeLesson(state,id);
      const next=index+1;
      const flow=mapField(growth,"lessonFlow");
      const cursor=position.offset+Math.min(next,lesson.steps.length+3);
      flow[id]={...(flow[id]===undefined ? {} : object(flow[id])),current:cursor,unlocked:cursor};
      const stages=mapField(growth,"stages");
      const experiments=mapField(growth,"experimentCodes");
      bases[id]=lesson.code;
      if (position.phase==="project") {
        const project=experiments[id];
        finishLesson(growth,state,lesson,typeof project==="string" ? project : code);
        return "save";
      }
      drafts[id]=code;
      if (position.phase==="diagnose") {
        stages[id]=5;
        mapField(growth,"answers")["bug:"+id]=true;
        mapField(growth,"repairStarted")[id]=true;
        drafts[id]=lesson.bugRepair.brokenCode;
      } else {
        increment(state,"examples",1);
        if (position.phase==="repair") {
          stages[id]=6;
          increment(state,"fixes",1);
        } else if (position.phase==="experiment") {
          experiments[id]=code;
          stages[id]=4;
        } else {
          if (next===lesson.steps.length) experiments[id]=code;
          stages[id]=next===lesson.steps.length ? 3 : track==="html" ? next : 2;
        }
      }
      return "save";
    });
  }

  saveDraft(profile: string, lessonId: string, base: string, previous: string | undefined, code: string) {
    return this.edit(profile, get => {
      if (!/^(html|css|js):\d{1,3}$/.test(lessonId) || code.length > 30000) throw new Error("Invalid draft");
      const growth = get("growth");
      const drafts = growth["drafts"] === undefined ? {} : object(growth["drafts"]);
      const bases = growth["baseCodes"] === undefined ? {} : object(growth["baseCodes"]);
      if (drafts[lessonId] !== previous || (bases[lessonId] !== undefined && bases[lessonId] !== base)) {
        throw new Error("Draft or source changed");
      }
      drafts[lessonId] = code;
      bases[lessonId] = base;
      growth["drafts"] = drafts;
      growth["baseCodes"] = bases;
      return "save";
    });
  }

  saveIdeaCode(profile:string,id:string,previous:string,code:string){
    return this.edit(profile,get=>{
      const items=list(get("growth")["ideaQueue"]).filter(i=>i["id"]===id);
      if(items.length!==1 || (items[0]["starterCode"]??"")!==previous || code.length>2000 ||
         !["html","css","js"].includes(String(items[0]["course"]))) throw new Error("Changed idea");
      items[0]["starterCode"]=code;
      return "save";
    });
  }

  idea(profile: string, action: { add: string; topic: Topic } | { id: string; mode: "tried" | "remove" }) {
    return this.edit(profile, get => {
      const growth = get("growth");
      const queue = list(growth["ideaQueue"]);
      if (queue.some(i => typeof i["text"] !== "string" || typeof i["id"] !== "string")) throw new Error("Invalid idea");
      if ("add" in action) {
        const text = action.add.trim().slice(0,160);
        if (!text) throw new Error("Empty idea");
        if (queue.some(i => i["text"] === text && !i["tried"])) return "duplicate";
        queue.push({ id: "idea-" + crypto.randomUUID(), text, course: action.topic.track,
          topicIndex: action.topic.index, starterCode: "", createdAt: localDay(), tried: false });
        growth["ideaQueue"] = queue.slice(-12);
      } else {
        const matches = queue.filter(i => i["id"] === action.id);
        if (matches.length !== 1) throw new Error("Ambiguous idea");
        if (action.mode === "tried") matches[0]["tried"] = true;
        else growth["ideaQueue"] = queue.filter(i => i !== matches[0]);
      }
      return "save";
    });
  }

  finish(profile: string, day: string, topic: Topic, input: string, label: string, english: boolean) {
    return this.edit(profile, get => {
      const growth = get("growth");
      const daily = growth["daily"] === undefined ? {} : object(growth["daily"]);
      const parts = list(growth["projectParts"]);
      const id = "daily-" + day;
      if (day !== localDay()) throw new Error("Expired challenge");
      if ((daily["day"] === day && daily["completed"] === true) || parts.some(p => p["id"] === id)) return "duplicate";
      const state = get("state");
      const progress = state["progress"] === undefined ? 0 : state["progress"];
      if (typeof progress !== "number" || !Number.isFinite(progress) || progress < 0 || progress > 100) throw new Error("Invalid progress");
      state["progress"] = Math.min(100, progress + 1);
      let note = input.trim().slice(0,120);
      if (!note) throw new Error("Empty answer");
      if (topic.track === "css") {
        const card = get("profile");
        if (!colors.some(c => c === input) || (card["color"] ?? "forest") === input) throw new Error("Invalid color");
        card["color"] = input;
        note = label;
      }
      if (isTodo(topic)) {
        const data = growth["projectData"] === undefined ? {} : object(growth["projectData"]);
        const todos = data["todos"] === undefined ? [] : data["todos"];
        if (!Array.isArray(todos) || todos.some(t => typeof t !== "string")) throw new Error("Invalid tasks");
        data["todos"] = [...todos, note.slice(0,80)].slice(-60);
        growth["projectData"] = data;
      }
      const result = english ? 'Added to your project: ' + note : 'اتضاف لمشروعك «' + note + '»';
      growth["daily"] = { ...daily, day, completed: true, topic: topic.title, result };
      growth["projectParts"] = [...parts, { id, label: label + " · " + topic.title, course: topic.track,
        objective: result, note, code: "" }];
      return "save";
    });
  }
}

export function isTodo(topic: Topic): boolean {
  return topic.track === "js" && /Array|Loop|Iteration|مصفوف|حلقات|حلقة|تكرار/i.test(topic.title);
}
