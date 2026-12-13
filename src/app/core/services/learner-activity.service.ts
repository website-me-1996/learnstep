import { Injectable, inject } from "@angular/core";
import { CourseTrack } from "../../shared/models/curriculum";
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
