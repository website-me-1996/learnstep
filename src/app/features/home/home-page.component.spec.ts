import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";
import { describe, expect, it } from "vitest";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerGrowthService } from "../../core/services/learner-growth.service";
import { LearnerResumeService } from "../../core/services/learner-resume.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import { CourseCatalogEntry } from "../../shared/models/curriculum";
import { LearnerResumeResult } from "../../shared/models/learner-resume";
import { LearnerProgressResult, LearnerProgressSnapshot } from "../../shared/models/learner-progress";
import { AccountCloudService } from "../../core/services/account-cloud.service";
import { signal } from "@angular/core";
import { TrackCompletionService } from "../../core/services/track-completion.service";
import { LEARNER_STORAGE } from "../../core/services/learner-storage.service";
import { HomePageComponent } from "./home-page.component";

const course: CourseCatalogEntry = {
  track: "html",
  title: "مسار HTML",
  description: "منهج HTML",
  titleEn: "HTML path",
  descriptionEn: "The current HTML curriculum.",
  totalLessons: 54
};

const progress: LearnerProgressSnapshot = {
  profile: { id: "learner-home-test", name: "Amina" },
  completedLessons: 4,
  examplesRun: 7,
  corrections: 2,
  focusMinutes: 12,
  earnedStars: 3,
  weeklyAttempts: 5,
  weeklyActivity: [],
  weeklyCoaching: null,
  unavailableSources: []
};

const htmlCourse = {
  track: "html" as const,
  title: "مسار HTML",
  description: "منهج HTML",
  totalLessons: 2,
  lessons: [
    { id: "html-01-introduction", legacyId: "html:0", title: "Document structure", steps: [] },
    { id: "html-02-elements", legacyId: "html:1", title: "HTML elements", steps: [] }
  ]
};

async function createPage(
  loadCatalog: () => ReturnType<CurriculumDataService["loadCatalog"]>,
  snapshot: LearnerProgressResult,
  resume: LearnerResumeResult = { ok: true, value: null },
  account: string | null = null
) {
  await TestBed.configureTestingModule({
    imports: [HomePageComponent],
    providers: [
      provideRouter([]),
      {provide: TrackCompletionService, useValue: {read: async () => []}},
      {provide: LEARNER_STORAGE, useValue: null},
      { provide: AccountCloudService, useValue: { account: signal(account), phase: signal(account ? "ready" : "guest") } },
      { provide: AppearancePreferencesService, useValue: { locale: () => "en", stars: () => 0, text: (_ar: string, en: string) => en } },
      { provide: CurriculumDataService, useValue: { loadCatalog, loadCourse: () => of(htmlCourse) } },
      { provide: LearnerGrowthService, useValue: { read: () => ({ ok: true, value: null }) } },
      { provide: LearnerProgressService, useValue: { snapshot: () => snapshot } },
      { provide: LearnerResumeService, useValue: { selection: () => resume } }
    ]
  }).compileComponents();
  const fixture = TestBed.createComponent(HomePageComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe("Angular home page", () => {
  it("shows current curriculum and active-profile progress from their data services", async () => {
    const fixture = await createPage(() => of([course]), { ok: true, value: progress });
    const text = fixture.nativeElement.textContent as string;

    expect(fixture.nativeElement.querySelectorAll("[data-home-primary]")).toHaveLength(1);
    expect(fixture.nativeElement.querySelector("[data-home-primary]").getAttribute("href")).toBe("/learning-paths/html/html-01-introduction");
    expect(fixture.nativeElement.querySelectorAll(".home-disclosure[open]")).toHaveLength(0);
    expect(fixture.nativeElement.querySelector(".home-course-card h3").getAttribute("title")).toBe("HTML path");
    expect(text).toContain("Build web page structure");
    expect(text).toContain("Amina");
    expect(fixture.nativeElement.querySelector(".home-course-description").getAttribute("title")).toBe("The current HTML curriculum.");
    expect(text).toContain("54");
    expect(text).toContain("4");
    expect(fixture.nativeElement.querySelector('a[href="/learning-paths/html"]')).not.toBeNull();
  });

  it("shows a visitor landing without fake learner metrics and leaves the lessons accessible", async () => {
    const fixture = await createPage(() => of([course]), {ok:true,value:progress});
    expect(fixture.nativeElement.querySelector('[data-home-mode="visitor"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector(".home-visitor-benefits")).not.toBeNull();
    expect(fixture.nativeElement.querySelector(".home-dashboard-stats")).toBeNull();
    expect(fixture.nativeElement.querySelector('.home-join a[href="/api/account/v1/login"]')).not.toBeNull();
  });

  it("uses the real learner snapshot when signed in, with no invented success rate", async () => {
    const fixture = await createPage(() => of([course]), {ok:true,value:progress}, {ok:true,value:null}, "test-account");
    expect(fixture.nativeElement.querySelector('[data-home-mode="learner"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector(".home-visitor-benefits")).toBeNull();
    expect(fixture.nativeElement.querySelector(".home-dashboard-stats").textContent).toContain("Unavailable");
    expect(fixture.nativeElement.querySelector(".home-dashboard-stats").textContent).toContain("4");
  });

  it("reports catalog and storage failures instead of showing invented fallback values", async () => {
    const fixture = await createPage(
      () => throwError(() => new Error("offline")),
      { ok: false, error: "storage-unavailable" }
    );
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain("Curriculum files could not be loaded");
    expect(text).toContain("Browser storage is unavailable");
    expect(fixture.nativeElement.querySelectorAll(".home-course-card")).toHaveLength(0);
  });

  it("opens the exact saved lesson after matching its legacy ID, and explains completion limits", async () => {
    const fixture = await createPage(
      () => of([course]),
      { ok: true, value: progress },
      { ok: true, value: { kind: "lesson", track: "html", legacyId: "html:0", completed: false } }
    );
    const link = fixture.nativeElement.querySelector(".home-resume-link") as HTMLAnchorElement;

    expect(link.getAttribute("href")).toBe("/learning-paths/html/html-01-introduction");
    expect(fixture.nativeElement.querySelectorAll("[data-home-primary]")).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain("Lesson completion is not recorded automatically");
    expect(fixture.nativeElement.textContent).toContain("Open lesson 1");
  });

  it("moves to the next real lesson when the saved lesson is complete", async () => {
    const fixture = await createPage(
      () => of([course]),
      { ok: true, value: progress },
      { ok: true, value: { kind: "lesson", track: "html", legacyId: "html:0", completed: true } }
    );
    const link = fixture.nativeElement.querySelector(".home-resume-link") as HTMLAnchorElement;

    expect(link.getAttribute("href")).toBe("/learning-paths/html/html-02-elements");
    expect(fixture.nativeElement.textContent).toContain("Open lesson 2");
  });

  it("does not construct a lesson link when its legacy ID does not match the current course", async () => {
    const fixture = await createPage(
      () => of([course]),
      { ok: true, value: progress },
      { ok: true, value: { kind: "lesson", track: "html", legacyId: "html:99", completed: false } }
    );

    expect(fixture.nativeElement.querySelector(".home-resume-link")).toBeNull();
    expect(fixture.nativeElement.textContent).toContain("did not match exactly one lesson");
  });

  it("includes a collapsed optional agent network panel with conformance marks on the home page", async () => {
    const fixture = await createPage(() => of([course]), { ok: true, value: progress });
    const panel = fixture.nativeElement.querySelector("learnstep-model-panel") as HTMLElement | null;
    expect(panel).not.toBeNull();
    expect(panel!.querySelector("details")?.hasAttribute("open")).toBe(false);
    expect(panel!.querySelector('[data-agent-check="key"]')).not.toBeNull();
    expect(panel!.querySelector('[data-agent-check="key-save"]')).not.toBeNull();
    expect(panel!.querySelector('[data-agent-check="input"]')).not.toBeNull();
    expect(panel!.querySelector('[data-agent-check="send"]')).not.toBeNull();
  });

  it("removes the daily challenge section and renders real curriculum and progress charts", async () => {
    const weeklyProgress: LearnerProgressSnapshot = {
      ...progress,
      weeklyActivity: [
        { at: Date.UTC(2026, 11, 13), attempts: 0 },
        { at: Date.UTC(2026, 11, 14), attempts: 2 },
        { at: Date.UTC(2026, 11, 15), attempts: 5 },
        { at: Date.UTC(2026, 11, 16), attempts: 1 },
        { at: Date.UTC(2026, 11, 17), attempts: 0 },
        { at: Date.UTC(2026, 11, 18), attempts: 3 },
        { at: Date.UTC(2026, 11, 19), attempts: 4 }
      ]
    };
    const fixture = await createPage(() => of([course]), { ok: true, value: weeklyProgress });
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('[data-home-section="activity"]')).toBeNull();
    expect(root.querySelector("learnstep-home-activity")).toBeNull();
    expect(root.querySelector('[data-home-section="curriculum-chart"]')).not.toBeNull();
    expect(root.querySelectorAll(".donut-segment")).toHaveLength(1);
    expect(root.querySelector('[data-home-chart="mastery"]')).not.toBeNull();
    expect(root.querySelector('[data-home-chart="weekly"]')).not.toBeNull();
    expect(root.querySelectorAll('[data-home-chart="weekly"] .bar-rect')).toHaveLength(7);
    expect(root.querySelector('[data-home-chart="tracks"]')).not.toBeNull();
    expect(root.querySelector(".home-stats dd")?.textContent?.trim()).toBe("4");
  });

});
