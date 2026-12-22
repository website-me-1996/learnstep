import { Component, inject } from "@angular/core";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { FocusAiService } from "../../../core/services/focus-ai.service";

@Component({
  selector: "learnstep-focus-toolbar",
  templateUrl: "./focus-toolbar.component.html",
  styleUrl: "./focus-toolbar.component.css"
})
export class FocusToolbarComponent {
  readonly focusAi = inject(FocusAiService);
  readonly a = inject(AppearancePreferencesService);
  readonly shieldSlots = [0, 1, 2];
}
