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
    path: "**",
    loadComponent: () =>
      import("./features/not-found/not-found-page.component").then(module => module.NotFoundPageComponent)
  }
];
