import { AfterViewChecked, Component, DestroyRef, ElementRef, OnInit, ViewChild, inject, signal } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { filter } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";

type PracticeView = "practice" | "practice-lab";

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
  private loadStarted = false;

  private readonly onHashChange = () => this.syncLocation();

  ngOnInit(): void {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.syncLocation());
    window.addEventListener("hashchange", this.onHashChange);
    this.destroyRef.onDestroy(() => window.removeEventListener("hashchange", this.onHashChange));

    const initialHash = window.location.hash.slice(1);
    if (window.location.pathname === "/" && (initialHash === "practice" || initialHash.startsWith("practice/"))) {
      void this.router.navigateByUrl("/" + initialHash);
    } else {
      this.syncLocation();
    }
  }

  ngAfterViewChecked(): void {
    if (!this.mounted() || !this.host || this.loadStarted) return;
    this.loadStarted = true;
    this.loadLegacyPractice();
  }

  reload(): void {
    window.location.reload();
  }

  private syncLocation(): void {
    const pathname = this.router.url.split(/[?#]/)[0];
    if (!/^\/practice(?:\/|$)/.test(pathname)) {
      this.visible.set(false);
      if (this.loaded()) this.dispatchView("other", "");
      return;
    }

    this.mounted.set(true);
    this.visible.set(true);
    const hash = window.location.hash.slice(1);
    const fragment = hash === "practice" || hash.startsWith("practice/")
      ? hash
      : pathname.slice(1);
    const view: PracticeView = fragment.split("/").length >= 3 ? "practice-lab" : "practice";
    this.view.set(view);
    document.documentElement.dataset["learningView"] = this.loaded() ? view : "practice";
    if (this.loaded()) this.dispatchView(view, fragment);
  }

  private dispatchView(view: string, fragment: string): void {
    document.documentElement.dataset["learningView"] = view;
    window.dispatchEvent(new CustomEvent("steplearn:viewchange", { detail: { view, fragment } }));
  }

  private loadLegacyPractice(): void {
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
        void this.router.navigateByUrl(view === "practice" ? "/practice" : "/learning-paths");
      };
    }
    window.LearnStepPracticeWorkerFactory = () =>
      new Worker(new URL("./practice-sqlite-worker.angular.js", import.meta.url), { type: "module" });

    document.documentElement.dataset["learningView"] = "practice";
    void import("../../../../practice-ui.js").then(() => {
      this.loaded.set(true);
      this.error.set(null);
      this.syncLocation();
    }).catch(() => {
      this.error.set(this.appearance.text(
        "تعذر تحميل مشغّل التمارين الحالي. أعد تحميل صفحة المعاينة وحاول مجددًا.",
        "The current exercise runner could not be loaded. Reload the preview page and try again."
      ));
    });
  }
}
