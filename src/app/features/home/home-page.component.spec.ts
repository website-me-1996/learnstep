import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";
import { describe, expect, it } from "vitest";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import { CourseCatalogEntry } from "../../shared/models/curriculum";
import { LearnerProgressResult, LearnerProgressSnapshot } from "../../shared/models/learner-progress";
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

async function createPage(
  loadCatalog: () => ReturnType<CurriculumDataService["loadCatalog"]>,
  snapshot: LearnerProgressResult
) {
  await TestBed.configureTestingModule({
    imports: [HomePageComponent],
    providers: [
      provideRouter([]),
      { provide: AppearancePreferencesService, useValue: { locale: () => "en", text: (_ar: string, en: string) => en } },
      { provide: CurriculumDataService, useValue: { loadCatalog } },
      { provide: LearnerProgressService, useValue: { snapshot: () => snapshot } }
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

    expect(text).toContain("HTML path");
    expect(text).toContain("Amina");
    expect(text).toContain("current HTML curriculum");
    expect(text).toContain("54");
    expect(text).toContain("4");
    expect(fixture.nativeElement.querySelector('a[href="/learning-paths/html"]')).not.toBeNull();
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
});
