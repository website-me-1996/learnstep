import { Component, inject, signal } from "@angular/core";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { FocusAiService } from "../../../core/services/focus-ai.service";

const FOCUS_ONBOARDING_KEY = "ls-focus-toolbar-onboarding-v1";

@Component({
  selector: "learnstep-focus-toolbar",
  templateUrl: "./focus-toolbar.component.html",
  styleUrl: "./focus-toolbar.component.css"
})
export class FocusToolbarComponent {
  readonly focusAi = inject(FocusAiService);
  readonly a = inject(AppearancePreferencesService);
  readonly shieldSlots = [0, 1, 2];
  readonly showOnboarding = signal(this.shouldShowOnboarding());

  private shouldShowOnboarding(): boolean {
    try {
      return globalThis.localStorage?.getItem(FOCUS_ONBOARDING_KEY) !== "1";
    } catch {
      return false;
    }
  }

  dismissOnboarding(): void {
    this.showOnboarding.set(false);
    try {
      globalThis.localStorage?.setItem(FOCUS_ONBOARDING_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }
}
