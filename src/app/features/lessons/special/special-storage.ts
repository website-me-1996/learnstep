import { Injectable, inject } from "@angular/core";
import { LearnerStorageService, LEARNER_STORAGE } from "../../../core/services/learner-storage.service";
import { CourseLesson } from "../../../shared/models/curriculum";

export function record(value:unknown):value is Record<string,unknown> {
  return !!value && typeof value==="object" && !Array.isArray(value);
}

@Injectable()
export class SpecialStorage {
  private readonly reader=inject(LearnerStorageService);
  private readonly active=this.reader.activeProfile();
  readonly profile=this.active.ok ? this.active.value.profile.id : "";
  readonly storage=inject(LEARNER_STORAGE) as Storage|null;

  current() {
    const active=this.reader.activeProfile();
    return active.ok && active.value.profile.id===this.profile ? active.value.keys : null;
  }

  resume(track:"csharp"|"angular",lesson:CourseLesson,step:number) {
    const keys=this.current();
    if (!keys || !this.storage) return false;
    try {
      const raw=this.storage.getItem(keys.state);
      const value=raw===null ? {} : JSON.parse(raw);
      if (!record(value)) return false;
      value["resumeTrack"]=track;
      value["resumeSpecial"]={track,lessonId:lesson.id,title:lesson.title,step:step+1};
      this.storage.setItem(keys.state,JSON.stringify(value));
      window.dispatchEvent(new Event("steplearn:progress-saved"));
      return true;
    } catch { return false; }
  }
}
