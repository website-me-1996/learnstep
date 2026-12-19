import { AdaptiveComponent } from "../adaptive/adaptive.component";
import { identify } from "../adaptive/adaptive";
import { Component, DestroyRef, computed, inject, input, output, signal } from "@angular/core";
import { LocalTutorService } from "../../core/services/local-tutor.service";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumLocaleService } from "../../core/services/curriculum-locale.service";
import { diagnoseCodeAttempt, type CoachingStyle, type DiagnosticAttemptInput } from "../../core/services/native-code-diagnostics";
import { buildReexplanations } from "../../core/services/reexplain";

export interface Attempt extends DiagnosticAttemptInput {}

// Exported helper kept for unit tests and grounded candidate generation.
export function adviceFor(attempt: Attempt): [string[], string[], string[]] {
  const diag = diagnoseCodeAttempt(attempt);
  const observed = attempt.observed?.map(text => text.trim().slice(0, 400));
  const hasObserved = !!(observed && observed[0] && observed[1]);
  const lineFocus: [string, string] = attempt.kind === "concept"
    ? ["توقّع أثر كل اختيار قبل ما تقرر.", "Predict the effect of each choice before deciding."]
    : attempt.line
      ? [`راجع السطر ${attempt.line} وحده.`, `Inspect line ${attempt.line} alone.`]
      : [diag.styles.steps[0], diag.styles.steps[1]];
  const third: [string, string] = hasObserved
    ? [observed![0] + " " + lineFocus[0], observed![1] + " " + lineFocus[1]]
    : lineFocus;
  return [
    [diag.tier1[0], diag.tier1[1]],
    [diag.tier2[0], diag.tier2[1]],
    third
  ];
}

export function attemptInput(attempt: Attempt, language: "ar" | "en" = "en") {
  const diag = diagnoseCodeAttempt(attempt);
  return {
    purpose: "error",
    track: attempt.track,
    diagnostic: diag.kind,
    stage: 1,
    language,
    concept: attempt.task.slice(0, 180),
    excerpt: (attempt.excerpt ?? diag.snippet).slice(0, 300),
    evidence: { line: diag.lineNumber ?? attempt.line, diagnosis: attempt.observed?.[language === "ar" ? 0 : 1]?.slice(0, 400) },
    verifiedDiagnostic: attempt.observed?.[language === "ar" ? 0 : 1]?.slice(0, 400),
    options: adviceFor(attempt).map(pair => pair[language === "ar" ? 0 : 1])
  };
}

@Component({
  selector: "learnstep-attempt-coach",
  imports: [AdaptiveComponent],
  template: `
    @if (builtIn()) {
      @if (stage() > 0) {
        <div class="native-hint-box" role="status" dir="auto" data-source="learnstep-native">
          <div class="hint-head">
            <span class="hint-badge">{{ stage() === 1 ? a.text("تلميح موجّه", "Targeted hint") : a.text("تلميح ذكي مخصّص", "Smart personalized hint") }}</span>
            @if (analysis().diagnosis.lineNumber; as ln) {
              <span class="hint-line">{{ a.text("السطر " + ln, "Line " + ln) }}</span>
            }
            @if (stage() >= 2 && tutor.status().enabled) {
              <span class="hint-style-chip">{{ styleLabel(analysis().style) }}</span>
            }
          </div>
          <p class="attempt-hint">{{ a.text(activePair()[0], activePair()[1]) }}</p>
          @if (stage() >= 2 && tutor.status().enabled) {
            <p class="hint-style-tip" dir="auto">{{ a.text(styleTip()[0], styleTip()[1]) }}</p>
          }
          @if (analysis().diagnosis.visualDiagram; as diagram) {
            <p class="hint-visual" dir="auto">{{ a.text(diagram[0], diagram[1]) }}</p>
          }
          @if (activeReexplanation(); as alt) {
            <div class="reexplain-panel" data-reexplain-text dir="auto">
              <span class="reexplain-label">{{ a.text(alt.label[0], alt.label[1]) }} ({{ alt.index + 1 }}/3)</span>
              <p>{{ a.text(alt.text[0], alt.text[1]) }}</p>
            </div>
          }
          @if (stage() >= 2 && tutor.status().enabled) {
            <small class="hint-profile-meta">
              @if (analysis().profile.phase === 'personalized') {
                {{ a.text("مخصّص وفق أسلوبك المثبت خلال 14 يومًا من الدراسة الفعلية.", "Tailored to your proven style from 14 days of real study.") }}
              } @else {
                {{ a.text("المدرّب يتعرّف على أسلوب فهمك (" + analysis().profile.calibration.readinessPercent + "% نحو خطة الـ 14 يومًا).", "Calibrating to your comprehension style (" + analysis().profile.calibration.readinessPercent + "% toward 14-day personalization).") }}
              }
            </small>
          }
        </div>
      }
      <div class="hint-actions">
        @if (stage() < 2) {
          <button type="button" (click)="showHint()">
            {{ stage() ? a.text("تلميح أوضح", "More detail") : a.text("تلميح لمحاولتي", "Hint for my attempt") }}
          </button>
        }
        @if (stage() > 0 && tutor.status().enabled) {
          <button type="button" class="reexplain-btn" data-reexplain-btn (click)="nextReexplanation()">
            {{ reexplainIndex() < 0
              ? a.text("اشرح بطريقة تانية", "Explain another way")
              : a.text("طريقة تانية (" + ((reexplainIndex() + 1) % 3 + 1) + "/3)", "Another angle (" + ((reexplainIndex() + 1) % 3 + 1) + "/3)") }}
          </button>
        }
      </div>
    } @else if (showSmartButton() && tutor.status().enabled) {
      <button type="button" (click)="toggleSmartHint()">
        {{ smartOpen() ? a.text("إخفاء التلميح الذكي", "Hide smart hint") : a.text("تلميح ذكي لمحاولتي", "Smart hint for this attempt") }}
      </button>
      @if (smartOpen()) {
        <div role="status" class="model-hint-result native-hint-box" data-source="learnstep-native" dir="auto">
          <div class="hint-head">
            <span class="hint-badge">{{ a.text(tutor.status().nameAr, tutor.status().nameEn) }}</span>
            @if (analysis().diagnosis.lineNumber; as ln) {
              <span class="hint-line">{{ a.text("السطر " + ln, "Line " + ln) }}</span>
            }
            <span class="hint-style-chip">{{ styleLabel(analysis().style) }}</span>
          </div>
          <p>{{ a.text(analysis().diagnosis.tier1[0], analysis().diagnosis.tier1[1]) }}</p>
          <p class="hint-style-tip">{{ a.text(styleTip()[0], styleTip()[1]) }}</p>
          @if (activeReexplanation(); as alt) {
            <div class="reexplain-panel" data-reexplain-text dir="auto">
              <span class="reexplain-label">{{ a.text(alt.label[0], alt.label[1]) }} ({{ alt.index + 1 }}/3)</span>
              <p>{{ a.text(alt.text[0], alt.text[1]) }}</p>
            </div>
          }
          <button type="button" class="reexplain-btn" data-reexplain-btn (click)="nextReexplanation()">
            {{ reexplainIndex() < 0
              ? a.text("اشرح بطريقة تانية", "Explain another way")
              : a.text("طريقة تانية (" + ((reexplainIndex() + 1) % 3 + 1) + "/3)", "Another angle (" + ((reexplainIndex() + 1) % 3 + 1) + "/3)") }}
          </button>
        </div>
      }
    }

    @if (a.locale() === "ar" && skill(); as key) {
      <details class="adapt">
        <summary>تدريب قصير على نفس الفكرة</summary>
        @for (item of [attempt()]; track item) {
          <learnstep-adaptive [profile]="item.profile" [focus]="key" />
        }
      </details>
    }

    <details class="intelligence">
      <summary>{{ a.text("اسأل عن محاولتك", "Ask about your attempt") }}</summary>
      <input
        #question
        maxlength="180"
        [placeholder]="a.text('مثال: فين المشكلة؟ أو بسطها؟ أو إيه الفرق بين WHERE و HAVING؟', 'Example: Where is my mistake? Explain another way, or WHERE vs HAVING?')"
        [attr.aria-label]="a.text('سؤال عن المحاولة', 'Question about your attempt')"
        (input)="resetReply()"
        (keydown.enter)="$event.preventDefault(); explain(question.value)" />
      <button type="button" (click)="explain(question.value)">{{ a.text("اشرح لي", "Explain") }}</button>
      @if (localReply(); as reply) {
        <p dir="auto" role="status">{{ reply }}</p>
      }
    </details>
  `,
  styles: [`
    button { font:inherit; color:var(--app-accent); background:var(--app-surface);
      cursor:pointer; border:1px solid currentColor; border-radius:.7rem; min-height:44px; padding:.45rem .85rem }
    div { margin-block:.5rem; line-height:1.7; overflow-wrap:anywhere }
    .hint-actions { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; margin-block:.4rem }
    .hint-actions:empty { display:none }
    .native-hint-box { padding:.75rem .9rem; border-radius:.85rem; border:1px solid var(--app-line); background:var(--app-raised); display:grid; gap:.45rem }
    .hint-head { display:flex; flex-wrap:wrap; align-items:center; gap:.45rem; margin:0 }
    .hint-badge,.hint-line,.hint-style-chip,.reexplain-label { font-size:.76rem; font-weight:700; padding:.15rem .55rem; border-radius:999px; background:var(--app-soft); color:var(--app-accent); width:fit-content }
    .hint-line { background:var(--app-surface); border:1px solid var(--app-line); color:var(--app-ink) }
    .attempt-hint,.hint-style-tip { margin:0 }
    .hint-style-tip { padding:.5rem .7rem; border-radius:.65rem; background:var(--app-surface); border-inline-start:3px solid var(--app-green) }
    .reexplain-panel { margin:0; padding:.6rem .75rem; border-radius:.7rem; background:var(--app-surface); border:1px dashed var(--app-accent); display:grid; gap:.35rem }
    .reexplain-panel p { margin:0; white-space:pre-wrap; line-height:1.75 }
    .reexplain-btn { border-style:dashed }
    .hint-profile-meta { font-size:.76rem; color:var(--app-muted) }
    .intelligence { margin-block:.8rem; padding:.75rem; border-radius:.8rem; background:var(--app-surface); border:1px solid var(--app-line); overflow-wrap:anywhere }
    summary { cursor:pointer; color:var(--app-accent); font-weight:700 }
    input { display:block; box-sizing:border-box; margin-block:.6rem; width:100%; background:transparent; color:inherit; border:1px solid currentColor; border-radius:.6rem; padding:.7rem; font:inherit }
    .intelligence p { white-space:pre-wrap; line-height:1.8 }
    .hint-visual { margin:0; border:1px solid var(--app-accent); padding:.55rem .7rem; border-radius:.7rem; line-height:1.7; background:var(--app-surface) }
  `]
})
export class AttemptCoachComponent {
  readonly attempt = input.required<Attempt>();
  readonly builtIn = input(true);
  readonly showSmartButton = input(true);
  readonly hintShown = output<number>();

  readonly tutor = inject(LocalTutorService);
  readonly a = inject(AppearancePreferencesService);
  private readonly locale = inject(CurriculumLocaleService);
  private readonly ref = inject(DestroyRef);

  readonly skill = computed(() => identify(this.attempt().track, this.attempt().task));
  readonly analysis = computed(() => this.tutor.diagnoseAttempt(this.attempt()));

  private readonly hintState = signal<{ attempt: Attempt; stage: number } | null>(null);
  readonly stage = computed(() => {
    const state = this.hintState();
    return state?.attempt === this.attempt() ? state.stage : 0;
  });

  private readonly smartState = signal<Attempt | null>(null);
  readonly smartOpen = computed(() => this.smartState() === this.attempt());

  private readonly reexplainState = signal<{ attempt: Attempt; index: number } | null>(null);
  readonly reexplainIndex = computed(() => {
    const state = this.reexplainState();
    return state?.attempt === this.attempt() ? state.index : -1;
  });
  readonly reexplanations = computed(() => buildReexplanations(this.attempt(), this.analysis().diagnosis));
  readonly activeReexplanation = computed(() => {
    const idx = this.reexplainIndex();
    return idx >= 0 ? this.reexplanations()[idx] ?? null : null;
  });

  readonly activePair = computed<readonly [string, string]>(() => {
    const diag = this.analysis().diagnosis;
    return this.stage() >= 2 ? diag.tier2 : diag.tier1;
  });

  readonly styleTip = computed<readonly [string, string]>(() => {
    const { diagnosis, style } = this.analysis();
    return diagnosis.styles[style];
  });

  private requestId = 0;
  private readonly response = signal<{ attempt: Attempt; message: string } | null>(null);
  readonly localReply = computed(() => {
    const result = this.response();
    return result?.attempt === this.attempt() ? result.message : null;
  });

  styleLabel(style: CoachingStyle): string {
    const map: Record<CoachingStyle, [string, string]> = {
      visual: ["أسلوب بصري", "Visual map"],
      steps: ["خطوة بخطوة", "Step-by-step"],
      example: ["مقارنة سريعة", "Quick comparison"]
    };
    return this.a.text(...map[style]);
  }

  showHint(): void {
    if (this.stage() >= 2) return;
    const next = this.stage() + 1;
    const currentAttempt = this.attempt();
    this.hintState.set({ attempt: currentAttempt, stage: next });
    if (this.tutor.status().enabled) {
      this.tutor.noteHintShown(currentAttempt.profile, currentAttempt.track, currentAttempt.task, this.analysis().style, currentAttempt.attemptKey);
    }
    this.hintShown.emit(next);
  }

  nextReexplanation(): string {
    const currentAttempt = this.attempt();
    const angles = this.reexplanations();
    const nextIdx = (this.reexplainIndex() + 1) % angles.length;
    this.reexplainState.set({ attempt: currentAttempt, index: nextIdx });
    const chosen = angles[nextIdx];
    const label = this.a.text(chosen.label[0], chosen.label[1]);
    const body = this.a.text(chosen.text[0], chosen.text[1]);
    return `${label} (${nextIdx + 1}/${angles.length}):\n${body}`;
  }

  toggleSmartHint(): void {
    const currentAttempt = this.attempt();
    if (this.smartOpen()) {
      this.smartState.set(null);
      return;
    }
    this.smartState.set(currentAttempt);
    this.tutor.noteHintShown(currentAttempt.profile, currentAttempt.track, currentAttempt.task, this.analysis().style, currentAttempt.attemptKey);
  }

  resetReply(): void {
    this.requestId++;
    this.response.set(null);
  }

  async explain(question: string): Promise<void> {
    const request = ++this.requestId;
    const attempt = this.attempt();
    const lang = this.a.locale();
    const current = () => !this.ref.destroyed && request === this.requestId && this.attempt() === attempt && this.a.locale() === lang;
    const diag = this.analysis().diagnosis;
    const evidence = lang === "en" ? diag.tier1[1] : diag.tier1[0];
    this.response.set({ attempt, message: this.a.text("جارٍ تحليل سؤالك محليًا…", "Analyzing your question locally…") });
    try {
      const { teach } = await import("./intelligence");
      if (!current()) return;
      const message = teach(
        question.slice(0, 180),
        attempt.track,
        evidence,
        lang,
        lang === "en" ? (track, text) => this.locale.translate(track as never, text) : undefined,
        () => this.nextReexplanation()
      );
      this.response.set({ attempt, message });
      if (this.builtIn() && this.stage() === 0) this.showHint();
    } catch {
      if (current()) {
        this.response.set({
          attempt,
          message: this.a.text("تعذّر تحميل الشرح. ", "Could not load explanation. ") + evidence
        });
      }
    }
  }
}
