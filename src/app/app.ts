import { Component } from "@angular/core";
import { RouterLink, RouterOutlet } from "@angular/router";
import { AppearancePreferencesService } from "./core/services/appearance-preferences.service";
import { PracticeHostComponent } from "./features/practice/practice-host.component";

@Component({
  imports: [PracticeHostComponent, RouterLink, RouterOutlet],
  selector: "app-root",
  styleUrl: "./app.css",
  templateUrl: "./app.html"
})
export class App {
  constructor(readonly appearance: AppearancePreferencesService) {}
}
