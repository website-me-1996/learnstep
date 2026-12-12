import { AfterViewChecked, Component, DestroyRef, ElementRef, OnInit, ViewChild, inject, signal } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { filter } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";

type PracticeView = "practice" | "practice-lab" | "build-page";
type PracticeEngine = "practice" | "build-page";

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
  readonly view = signal<PracticeView>("practice");
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  @ViewChild("host") private host?: ElementRef<HTMLElement>;
  private readonly loadedEngines = new Set<PracticeEngine>();
  private readonly loadingEngines = new Set<PracticeEngine>();
  private readonly failedEngines = new Set<PracticeEngine>();

  private readonly onHashChange = () => this.syncLocation();

  ngOnInit(): void {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.syncLocation());
    window.addEventListener("hashchange", this.onHashChange);
    this.destroyRef.onDestroy(() => window.removeEventListener("hashchange", this.onHashChange));

    const initialHash = window.location.hash.slice(1);
    if (window.location.pathname === "/" && (
      initialHash === "build-page" || initialHash === "practice" || initialHash.startsWith("practice/")
    )) {
      void this.router.navigateByUrl("/" + initialHash);
    } else {
      this.syncLocation();
    }
  }

  ngAfterViewChecked(): void {
    if (!this.mounted() || !this.host) return;
    const engine = this.engineFor(this.view());
    if (this.loadedEngines.has(engine) || this.loadingEngines.has(engine) || this.failedEngines.has(engine)) return;
    void this.loadLegacyEngine(engine);
  }

  reload(): void {
    window.location.reload();
  }

  private syncLocation(): void {
    const pathname = this.router.url.split(/[?#]/)[0];
    const isPracticePath = /^\/practice(?:\/|$)/.test(pathname);
    const isBuildPath = pathname === "/build-page";
    if (!isPracticePath && !isBuildPath) {
      this.visible.set(false);
      if (this.loadedEngines.size) this.dispatchView("other", "");
      return;
    }

    this.mounted.set(true);
    this.visible.set(true);
    const hash = window.location.hash.slice(1);
    const fragment = hash === "build-page" || hash === "practice" || hash.startsWith("practice/")
      ? hash
      : isBuildPath ? "build-page" : pathname.slice(1);
    const view: PracticeView = fragment === "build-page"
      ? "build-page"
      : fragment.split("/").length >= 3 ? "practice-lab" : "practice";
    this.view.set(view);
    const loaded = this.loadedEngines.has(this.engineFor(view));
    this.loaded.set(loaded);
    document.documentElement.dataset["learningView"] = loaded ? view : "practice";
    if (loaded) this.dispatchView(view, fragment);
  }

  private engineFor(view: PracticeView): PracticeEngine {
    return view === "build-page" ? "build-page" : "practice";
  }

  private dispatchView(view: string, fragment: string): void {
    document.documentElement.dataset["learningView"] = view;
    window.dispatchEvent(new CustomEvent("steplearn:viewchange", { detail: { view, fragment } }));
  }

  private async loadLegacyEngine(engine: PracticeEngine): Promise<void> {
    this.loadingEngines.add(engine);
    const active = this.learnerStorage.activeProfile();
    if (!active.ok) {
      this.error.set(this.appearance.text(
        "تعذرت قراءة ملف المتعلم؛ لم نحمّل التدريب حتى لا تختلط سجلاته.",
        "The learner profile could not be read, so practice was not loaded to avoid mixing records."
      ));
      this.failedEngines.add(engine);
      this.loadingEngines.delete(engine);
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

    document.documentElement.dataset["learningView"] = engine === "build-page" ? "build-page" : "practice";
    try {
      if (engine === "build-page") await import("../../../../guided-web.js");
      else await import("../../../../practice-ui.js");
      this.loadedEngines.add(engine);
      this.error.set(null);
      this.syncLocation();
    } catch {
      this.failedEngines.add(engine);
      this.error.set(this.appearance.text(
        "تعذر تحميل النشاط الحالي. أعد تحميل صفحة المعاينة وحاول مجددًا.",
        "The current activity could not be loaded. Reload the preview page and try again."
      ));
    } finally {
      this.loadingEngines.delete(engine);
    }
  }
}
