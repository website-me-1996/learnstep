import { Component, inject, input } from "@angular/core";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import type { CoachingStyle } from "../../core/services/native-code-diagnostics";
import type { ReexplanationAngle } from "../../core/services/reexplain";

export function coachingStyleLabel(style: CoachingStyle, a: AppearancePreferencesService): string {
  const map: Record<CoachingStyle, [string, string]> = {
    visual: ["أسلوب بصري", "Visual map"],
    steps: ["خطوة بخطوة", "Step-by-step"],
    example: ["مقارنة سريعة", "Quick comparison"]
  };
  return a.text(...map[style]);
}

export function reexplainButtonText(opened: boolean, a: AppearancePreferencesService): string {
  return opened
    ? a.text("زاوية شرح تانية ←", "Next angle →")
    : a.text("اشرح بطريقة تانية", "Explain another way");
}

@Component({
  selector: "learnstep-reexplain-panel",
  template: `
    @if (angle(); as alt) {
      <div class="reexplain-panel" data-reexplain-text aria-live="polite" dir="auto">
        <span class="reexplain-label">{{ a.text(alt.label[0], alt.label[1]) }} · {{ alt.index + 1 }}/{{ total() }}</span>
        <p>{{ a.text(alt.text[0], alt.text[1]) }}</p>
      </div>
    }
  `,
  styles: [`
    :host { display: block }
    .reexplain-panel {
      margin: 0;
      padding: .6rem .75rem;
      border-radius: .7rem;
      background: var(--app-surface);
      border: 1px dashed var(--app-accent);
      display: grid;
      gap: .35rem;
    }
    .reexplain-label {
      font-size: .76rem;
      font-weight: 700;
      padding: .15rem .55rem;
      border-radius: 999px;
      background: var(--app-soft);
      color: var(--app-accent);
      width: fit-content;
    }
    .reexplain-panel p {
      margin: 0;
      white-space: pre-wrap;
      line-height: 1.75;
    }
  `]
})
export class ReexplainPanelComponent {
  readonly angle = input<ReexplanationAngle | null>(null);
  readonly total = input(3);
  readonly a = inject(AppearancePreferencesService);
}
