import { Component, computed, input } from "@angular/core";
import { BidiTextComponent } from "../../shared/components/bidi-text.component";

export type LessonStepKind = "reading" | "practice" | "quiz";
export type LessonStatus = "idle" | "retry" | "success";

export interface LessonStatusStep {
  readonly id: string;
  readonly label: string;
  readonly kind?: LessonStepKind;
}

@Component({
  selector: "learnstep-lesson-status-banner",
  imports: [BidiTextComponent],
  template: `
    <section class="lesson-status" [attr.data-status]="status()" aria-live="polite">
      <div class="lesson-status__meta">
        <span class="lesson-status__kind" [attr.data-kind]="kind()">{{ kindLabel() }}</span>
        <span class="lesson-status__position">{{ positionLabel() }}</span>
      </div>
      <ol class="lesson-status__steps" [attr.aria-label]="stepsLabel()">
        @for (item of steps(); track item.id; let i = $index) {
          <li [class.is-done]="i < current()" [class.is-current]="i === current()" [class.is-upcoming]="i > current()">
            <span class="lesson-status__number" aria-hidden="true">{{ i < current() ? "✓" : i + 1 }}</span>
            <span class="lesson-status__label"><learnstep-bidi [text]="item.label" /></span>
          </li>
        }
      </ol>
      <p class="lesson-status__message">
        <span class="lesson-status__icon" aria-hidden="true">{{ icon() }}</span>
        <learnstep-bidi [text]="message()" />
      </p>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .lesson-status { border: 1px solid color-mix(in srgb, currentColor 14%, transparent); border-radius: 1rem; padding: .85rem 1rem; background: color-mix(in srgb, currentColor 4%, transparent); }
    .lesson-status[data-status="retry"] { border-color: #d97706; background: #fff7ed; }
    .lesson-status[data-status="success"] { border-color: #15803d; background: #f0fdf4; }
    .lesson-status__meta, .lesson-status__steps, .lesson-status__message { margin: 0; }
    .lesson-status__meta { display: flex; align-items: center; justify-content: space-between; gap: .75rem; font-size: .82rem; }
    .lesson-status__kind { border-radius: 999px; padding: .22rem .6rem; background: #e0e7ff; color: #3730a3; font-weight: 700; }
    .lesson-status__kind[data-kind="practice"] { background: #dcfce7; color: #166534; }
    .lesson-status__kind[data-kind="quiz"] { background: #fef3c7; color: #92400e; }
    .lesson-status__steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: .4rem; list-style: none; padding: 0; margin-top: .8rem; }
    .lesson-status__steps li { display: flex; align-items: center; gap: .35rem; min-width: 0; color: color-mix(in srgb, currentColor 58%, transparent); font-size: .78rem; }
    .lesson-status__steps li.is-current { color: inherit; font-weight: 800; }
    .lesson-status__number { display: grid; place-items: center; flex: 0 0 1.45rem; width: 1.45rem; height: 1.45rem; border: 1px solid currentColor; border-radius: 50%; }
    .lesson-status__label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lesson-status__message { display: flex; gap: .45rem; align-items: baseline; margin-top: .8rem; font-size: .9rem; }
    .lesson-status__icon { font-size: 1rem; }
    @media (max-width: 560px) { .lesson-status__steps { display: flex; overflow-x: auto; padding-bottom: .2rem; } .lesson-status__steps li { flex: 0 0 auto; } }
  `]
})
export class LessonStatusBannerComponent {
  readonly steps = input.required<readonly LessonStatusStep[]>();
  readonly current = input(0);
  readonly kind = input<LessonStepKind>("reading");
  readonly status = input<LessonStatus>("idle");
  readonly message = input("");

  readonly kindLabel = computed(() => {
    switch (this.kind()) {
      case "practice": return "تطبيق عملي";
      case "quiz": return "سؤال تحقّق";
      default: return "قراءة وملاحظة";
    }
  });
  readonly positionLabel = computed(() => `الخطوة ${this.current() + 1} من ${this.steps().length}`);
  readonly stepsLabel = computed(() => `مراحل الدرس: ${this.positionLabel()}`);
  readonly icon = computed(() => this.status() === "success" ? "🟢" : this.status() === "retry" ? "🟠" : "⚪");
}
