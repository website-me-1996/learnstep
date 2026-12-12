import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "",
    pathMatch: "full",
    redirectTo: "learning-paths"
  },
  {
    path: "learning-paths",
    loadChildren: () =>
      import("./features/learning-paths/learning-path.routes").then(module => module.LEARNING_PATH_ROUTES)
  },
  {
    path: "settings",
    loadComponent: () =>
      import("./features/settings/settings-page.component").then(module => module.SettingsPageComponent)
  },
  {
    path: "progress",
    loadComponent: () =>
      import("./features/progress/progress-page.component").then(module => module.ProgressPageComponent)
  },
  {
    path: "practice/:track/:labId",
    loadComponent: () =>
      import("./features/practice/practice-route-entry.component").then(module => module.PracticeRouteEntryComponent)
  },
  {
    path: "practice/:track",
    loadComponent: () =>
      import("./features/practice/practice-route-entry.component").then(module => module.PracticeRouteEntryComponent)
  },
  {
    path: "practice",
    loadComponent: () =>
      import("./features/practice/practice-route-entry.component").then(module => module.PracticeRouteEntryComponent)
  },
  {
    path: "build-page",
    loadComponent: () =>
      import("./features/practice/practice-route-entry.component").then(module => module.PracticeRouteEntryComponent)
  },
  {
    path: "**",
    loadComponent: () =>
      import("./features/not-found/not-found-page.component").then(module => module.NotFoundPageComponent)
  }
];
