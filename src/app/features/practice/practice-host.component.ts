import { AfterViewChecked, Component, DestroyRef, ElementRef, OnInit, ViewChild, inject, signal } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { filter } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";

@Component({
  selector: "learnstep-practice-host",
  styleUrl: "./practice-host.component.css",
  templateUrl: "./practice-host.component.html"
})
export class PracticeHostComponent implements OnInit, AfterViewChecked {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly learnerStorage = inject(LearnerStorageService);
  readonly appearance = inject(AppearancePreferencesService);
  readonly mounted = signal(false);
  readonly visible = signal(false);

  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  @ViewChild("host") private host?: ElementRef<HTMLElement>;
  private started = false;

  private readonly onHashChange = () => this.syncLocation();

  ngOnInit(): void {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.syncLocation());
    window.addEventListener("hashchange", this.onHashChange);
    this.destroyRef.onDestroy(() => window.removeEventListener("hashchange", this.onHashChange));

    this.syncLocation();
  }

  ngAfterViewChecked(): void {
    if (this.mounted() && this.host && !this.started) {
      this.started = true;
      void this.loadLegacyEngine();
    }
  }

  reload(): void { window.location.reload(); }

  followLabLink(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey || !(event.target instanceof Element)) return;
    const href = event.target.closest("a")?.getAttribute("href");
    if (!href || !/^#practice(?:\/[a-z0-9_-]+){0,2}$/i.test(href)) return;
    // A fragment-only link resolves against <base href="/"> and drops the current query.
    event.preventDefault();
    void this.router.navigate(["/" + href.slice(1)], {queryParamsHandling:"preserve"});
  }

  private syncLocation(): void {
    const hash = window.location.hash.slice(1);
    if (/^(?:project|build-page|practice(?:\/[a-z0-9_-]+){0,2})$/i.test(hash)) {
      const tree = this.router.parseUrl("/" + hash);
      const query = new URLSearchParams(window.location.search);
      for (const key of ["level", "topic"]) {
        const value = query.get(key);
        if (value && /^[a-z0-9-]+$/.test(value)) tree.queryParams[key] = value;
      }
      void this.router.navigateByUrl(tree, {replaceUrl:true});
      return;
    }
    const path = this.router.url.split(/[?#]/)[0];
    const lab = this.router.parseUrl(this.router.url).queryParams["classic"] === "1" && /^\/practice\/[^/]+\/[^/]+$/.test(path);
    if (lab) this.mounted.set(true);
    this.visible.set(lab);
    if (!this.loaded()) return;
    const view = lab ? "practice-lab" : "other";
    document.documentElement.dataset["learningView"] = view;
    window.dispatchEvent(new CustomEvent("steplearn:viewchange", {
      detail: {view, fragment:lab ? path.slice(1) : "", filters:this.router.parseUrl(this.router.url).queryParams}
    }));
  }

  private async loadLegacyEngine(): Promise<void> {
    const active = this.learnerStorage.activeProfile();
    if (!active.ok) {
      this.error.set(this.appearance.text(
        "تعذرت قراءة ملف المتعلم؛ لم نحمّل التدريب حتى لا تختلط سجلاته.",
        "The learner profile could not be read, so practice was not loaded to avoid mixing records."
      ));
      return;
    }

    if (!window.LearnerProfiles) {
      const profile = active.value.profile;
      window.LearnerProfiles = { active: () => profile };
    }
    if (!window.navigateLearningView) {
      window.navigateLearningView = view => {
        const path = view === "practice" ? "/practice" : view === "build-page" ? "/build-page" : "/learning-paths";
        void this.router.navigateByUrl(path);
      };
    }
    window.LearnStepPracticeWorkerFactory = () =>
      new Worker(new URL("./practice-sqlite-worker.angular.js", import.meta.url), { type: "module" });

    document.documentElement.dataset["learningView"] = "practice";
    try {
      await import("../../../../practice-ui.js");
      this.loaded.set(true);
      this.error.set(null);
      this.syncLocation();
    } catch {
      this.error.set(this.appearance.text(
        "تعذر تحميل النشاط الحالي. أعد تحميل صفحة المعاينة وحاول مجددًا.",
        "The current activity could not be loaded. Reload the preview page and try again."
      ));
    }
  }
}
