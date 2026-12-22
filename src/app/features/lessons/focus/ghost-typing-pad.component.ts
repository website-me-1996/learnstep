import { Component, computed, inject, input, linkedSignal, output } from "@angular/core";
import { evaluateGhostMatch, playHarmonicRewardChime } from "../../../core/focus-ai";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { FocusAiService } from "../../../core/services/focus-ai.service";

export type GhostCharState = "correct" | "wrong" | "cursor" | "pending";

export interface GhostCharToken {
  readonly char: string;
  readonly state: GhostCharState;
}

export function buildGhostCharTokens(typed: string, target: string): GhostCharToken[] {
  const a = (typed || "").replace(/\r\n/g, "\n");
  const b = (target || "").replace(/\r\n/g, "\n");
  const tokens: GhostCharToken[] = [];

  for (let i = 0; i < b.length; i++) {
    let state: GhostCharState;
    if (i < a.length) {
      state = a[i] === b[i] ? "correct" : "wrong";
    } else if (i === a.length) {
      state = "cursor";
    } else {
      state = "pending";
    }
    tokens.push({ char: b[i], state });
  }

  for (let i = b.length; i < a.length; i++) {
    tokens.push({ char: a[i], state: "wrong" });
  }

  return tokens;
}

@Component({
  selector: "learnstep-ghost-typing-pad",
  templateUrl: "./ghost-typing-pad.component.html",
  styleUrl: "./ghost-typing-pad.component.css"
})
export class GhostTypingPadComponent {
  readonly target = input.required<string>();
  readonly label = input<string>("");
  readonly applied = output<string>();

  readonly focusAi = inject(FocusAiService);
  readonly a = inject(AppearancePreferencesService);

  readonly normalizedTarget = computed(() => (this.target() || "").replace(/\r\n/g, "\n"));
  readonly typed = linkedSignal({ source: this.normalizedTarget, computation: () => "" });
  private readonly chimed = linkedSignal({ source: this.normalizedTarget, computation: () => false });

  readonly match = computed(() => evaluateGhostMatch(this.typed(), this.normalizedTarget()));
  readonly tokens = computed(() => buildGhostCharTokens(this.typed(), this.normalizedTarget()));

  onInput(raw: string): void {
    const prev = this.typed();
    const next = (raw || "").replace(/\r\n/g, "\n");
    const delta = next.length - prev.length;
    if (delta > 0) {
      this.focusAi.recordEditorDelta(delta, 0);
    } else if (delta < 0) {
      this.focusAi.recordEditorDelta(0, -delta);
    } else if (next !== prev) {
      this.focusAi.recordEditorDelta(1, 1);
    }

    this.typed.set(next);
    const result = evaluateGhostMatch(next, this.normalizedTarget());
    this.focusAi.updateGhostMatch(next, this.normalizedTarget());

    if (result.isComplete && !this.chimed()) {
      this.chimed.set(true);
      playHarmonicRewardChime(false, this.focusAi.sensoryEnabled());
    }
  }

  reset(): void {
    this.typed.set("");
    this.chimed.set(false);
    this.focusAi.updateGhostMatch("", this.normalizedTarget());
  }

  applyToEditor(): void {
    if (this.match().isComplete) {
      this.applied.emit(this.normalizedTarget());
    }
  }
}
