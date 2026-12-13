import { Injectable, inject } from "@angular/core";
import { LEARNER_STORAGE, LearnerStorageService } from "./learner-storage.service";

const registry = "khotwa-learners-v1";
const activeKey = "khotwa-active-learner-v1";
export type ProfileResult = "ok" | "invalid" | "duplicate" | "limit" | "failed" | "partial";

@Injectable({providedIn:"root"})
export class ProfileManagerService {
  private readonly reader = inject(LearnerStorageService);
  private readonly storage = inject(LEARNER_STORAGE) as Storage | null;

  select(id: string): ProfileResult {
    const profiles = this.reader.profiles();
    if (!this.storage || !profiles.ok) return "failed";
    if (!profiles.value.some(p=>p.id===id)) return "invalid";
    try {
      this.storage.setItem(activeKey,id);
      return "ok";
    } catch { return "failed"; }
  }

  create(input: string): ProfileResult {
    const store = this.storage;
    const name = input.replace(/\s+/g," ").trim().slice(0,32);
    if (!name) return "invalid";
    if (!store) return "failed";
    try {
      const before = store.getItem(registry);
      const profiles = this.reader.profiles();
      if (!profiles.ok) return "failed";
      if (profiles.value.length >= 30) return "limit";
      if (profiles.value.some(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase())) return "duplicate";
      const raw = before === null ? {profiles:[]} : JSON.parse(before);
      if (!Array.isArray(raw.profiles) || raw.profiles.length >= 30) return "failed";
      const id = "learner-" + crypto.randomUUID();
      raw.profiles.push({id,name});
      const next = JSON.stringify(raw);
      if (store.getItem(registry) !== before) return "failed";
      store.setItem(registry,next);
      if (this.select(id)==="ok") return "ok";
      try {
        if (store.getItem(registry)!==next) return "partial";
        if (before===null) store.removeItem(registry);
        else store.setItem(registry,before);
      } catch { return "partial"; }
      return "failed";
    } catch { return "failed"; }
  }
}
