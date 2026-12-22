import { Component, computed, inject, input, linkedSignal, signal } from "@angular/core";
import {
  FocusLessonMeta,
  build3xDrillsForLesson,
  playHarmonicRewardChime
} from "../../../core/focus-ai";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { FocusAiService } from "../../../core/services/focus-ai.service";

@Component({
  selector: "learnstep-syntax-rescue-panel",
  templateUrl: "./syntax-rescue-panel.component.html",
  styleUrl: "./syntax-rescue-panel.component.css"
})
export class SyntaxRescuePanelComponent {
  readonly lessonMeta = input.required<FocusLessonMeta>();
  readonly focusAi = inject(FocusAiService);
  readonly a = inject(AppearancePreferencesService);

  readonly drills = computed(() => build3xDrillsForLesson(this.lessonMeta()));
  readonly roundIndex = linkedSignal({ source: () => this.lessonMeta().id, computation: () => 0 });
  readonly drillDone = linkedSignal({ source: () => this.lessonMeta().id, computation: () => false });
  readonly drillFeedback = linkedSignal({ source: () => this.lessonMeta().id, computation: () => "" });
  readonly drillInput = signal("");

  readonly activeDrill = computed(() => this.drills()[this.roundIndex()] ?? this.drills()[0]);
  readonly dots = [0, 1, 2];

  onOpacityChange(event: Event): void {
    const raw = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(raw)) {
      this.focusAi.setGhostOpacity(raw);
    }
  }

  checkDrill(): void {
    const drill = this.activeDrill();
    if (!drill || this.drillDone()) return;
    const value = this.drillInput().trim();
    if (drill.rx.test(value)) {
      const next = this.roundIndex() + 1;
      this.drillInput.set("");
      if (next >= this.drills().length) {
        this.drillDone.set(true);
        this.drillFeedback.set(
          this.a.text("أحسنت! تم تثبيت الصياغة بالذاكرة العضلية 3/3.", "Great! Syntax locked into muscle memory 3/3.")
        );
        playHarmonicRewardChime(true, this.focusAi.sensoryEnabled());
      } else {
        this.roundIndex.set(next);
        this.drillFeedback.set(
          this.a.text("جولة صحيحة! انتقل للجولة التالية.", "Round passed! Move to the next round.")
        );
      }
    } else {
      this.drillFeedback.set(
        this.a.text("جرّب مرة أخرى باتباع شكل الصياغة أعلاه.", "Try again following the syntax shape above.")
      );
    }
  }

  resetDrills(): void {
    this.roundIndex.set(0);
    this.drillDone.set(false);
    this.drillInput.set("");
    this.drillFeedback.set("");
  }
}
