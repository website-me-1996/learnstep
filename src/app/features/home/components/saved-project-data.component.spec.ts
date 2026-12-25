import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { LearnerGrowthReadResult, LearnerGrowthService } from "../../../core/services/learner-growth.service";
import { SavedProjectDataComponent } from "./saved-project-data.component";

const appearance = {
  locale: () => "en",
  text: (_arabic: string, english: string) => english
};

async function createComponent(result: LearnerGrowthReadResult) {
  await TestBed.configureTestingModule({
    imports: [SavedProjectDataComponent],
    providers: [
      { provide: AppearancePreferencesService, useValue: appearance },
      { provide: LearnerGrowthService, useValue: { read: () => result } }
    ]
  }).compileComponents();
  const fixture = TestBed.createComponent(SavedProjectDataComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe("saved project data component", () => {
  it("displays actual local project content with merge, edit, preview, and ZIP export controls", async () => {
    const raw = { privateExtension: "preserved" };
    const fixture = await createComponent({
      ok: true,
      value: {
        raw,
        daily: { day: "", completed: false, topic: "", result: "" },
        ideaQueue: [],
        tinkerSnapshots: [],
        projectParts: [{
          id: "part-1",
          label: "Profile card",
          course: "html",
          objective: "Add a profile section",
          code: "<section>Saved</section>",
          note: "Keep it simple"
        }],
        projectData: {
          todos: ["Add a contact link"],
          note: "Project note",
          gallery: [{
            id: "photo-1",
            src: "data:image/jpeg;base64,YQ==",
            alt: "A project screenshot",
            caption: "First version"
          }],
          pageSection: { title: "My project", description: "A saved project description." }
        }
      }
    });
    const section = fixture.nativeElement.querySelector(".saved-project") as HTMLElement;

    expect(section.textContent).toContain("My project");
    expect(section.textContent).toContain("Add a contact link");
    expect(section.textContent).toContain("Profile card");
    expect(section.textContent).toContain("<section>Saved</section>");
    expect(section.querySelector("img")?.getAttribute("alt")).toBe("A project screenshot");
    expect(section.querySelector("input[type='checkbox']")).not.toBeNull();
    expect(section.querySelector("textarea.code-editor")).not.toBeNull();
    expect(section.textContent).toContain("Merge selected pieces");
    expect(section.textContent).toContain("Preview");
    expect(section.textContent).toContain("Export ZIP");
  });

  it("reports storage errors instead of hiding malformed project records", async () => {
    const fixture = await createComponent({ ok: false, error: "invalid-json" });
    expect(fixture.nativeElement.querySelector("[role='alert']")?.textContent)
      .toContain("Saved project data is malformed");
  });

  it("does not invent saved project records when the growth record is missing", async () => {
    const emptyFixture = await createComponent({ ok: true, value: null });
    expect(emptyFixture.nativeElement.textContent).toContain("No growth record is saved for this profile.");
  });
});
