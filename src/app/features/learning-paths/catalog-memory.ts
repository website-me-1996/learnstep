import { Injectable, inject, signal } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

@Injectable({providedIn: "root"})
export class CatalogMemory {
  readonly courses = signal("");
  readonly lessons = signal("");
  private track = "";

  constructor() {
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (!(event instanceof NavigationEnd)) return;
      if (!/^\/learning-paths(?:[/?#]|$)/.test(event.urlAfterRedirects)) {
        this.courses.set("");
        this.lessons.set("");
        this.track = "";
      }
    });
  }

  select(track: string) {
    if (this.track !== track) this.lessons.set("");
    this.track = track;
  }
}
