import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";

@Component({
  imports: [RouterLink],
  selector: "learnstep-not-found-page",
  styleUrl: "./not-found-page.component.css",
  templateUrl: "./not-found-page.component.html"
})
export class NotFoundPageComponent {
  constructor(readonly appearance: AppearancePreferencesService) {}
}
