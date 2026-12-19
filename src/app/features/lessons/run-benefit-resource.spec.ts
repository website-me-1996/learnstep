import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { afterEach, expect, it, vi } from "vitest";
import { RunBenefitComponent } from "./run-benefit.component";
import { LocalTutorService } from "../../core/services/local-tutor.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";

const context = {
  track: "js",
  concept: "for loop",
  conceptEn: "Loop",
  task: "for loop",
  lessonFact: "",
  submission: "for(let i=0;i<3;i++) console.log(i)"
};

afterEach(() => TestBed.resetTestingModule());

it("tailors run explanation instantly using the native local tutor without external inference", () => {
  const status = signal<{ enabled: boolean; state: "ready" | "off" }>({ enabled: true, state: "ready" });
  const benefitIndex = vi.fn(() => 1);
  TestBed.configureTestingModule({
    imports: [RunBenefitComponent],
    providers: [
      { provide: LocalTutorService, useValue: { status, benefitIndex } },
      { provide: LearnerStorageService, useValue: { activeProfile: () => ({ ok: true, value: { profile: { id: "default" } } }) } },
      { provide: AppearancePreferencesService, useValue: { locale: () => "en", text: (_ar: string, en: string) => en } }
    ]
  });

  const fixture = TestBed.createComponent(RunBenefitComponent);
  fixture.componentRef.setInput("context", context);
  fixture.detectChanges();

  const el = fixture.nativeElement.querySelector("[data-run-benefit]") as HTMLElement;
  expect(el.textContent?.trim()).not.toBe("");
  expect(el.getAttribute("data-source")).toBe("learnstep-native");
  expect(benefitIndex).toHaveBeenCalledWith("default");

  status.set({ enabled: false, state: "off" });
  fixture.detectChanges();
  expect(el.getAttribute("data-source")).toBe("rules");
});
