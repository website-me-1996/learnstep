import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "",
    pathMatch: "full",
    redirectTo: "home"
  },
  {
    path: "home",
    loadComponent: () =>
      import("./features/home/home-page.component").then(module => module.HomePageComponent)
  },
  {
    path: "dashboard",
    loadComponent: () => import("./features/dashboard/dashboard.component").then(module => module.DashboardComponent)
  },
  {
    path: "learning-paths",
    loadChildren: () =>
      import("./features/learning-paths/learning-path.routes").then(module => module.LEARNING_PATH_ROUTES)
  },
  {
    path: "profile",
    loadComponent: () => import("./features/profile/profile.component").then(module => module.ProfileComponent)
  },
  {
    path: "settings",
    loadComponent: () =>
      import("./features/settings/settings-page.component").then(module => module.SettingsPageComponent)
  },
  {
    path: "project",
    canDeactivate: [(page: {canLeave(): boolean | Promise<boolean>}) => page.canLeave()],
    loadComponent: () => import("./features/project/project.component").then(module => module.ProjectComponent)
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
      import("./features/practice/catalog.component").then(module => module.CatalogComponent)
  },
  {
    path: "practice",
    loadComponent: () =>
      import("./features/practice/catalog.component").then(module => module.CatalogComponent)
  },
  {
    path: "build-page",
    loadComponent: () =>
      import("./features/practice/build-page.component").then(module => module.BuildPageComponent)
  },
  {
    path: "**",
    loadComponent: () =>
      import("./features/not-found/not-found-page.component").then(module => module.NotFoundPageComponent)
  }
];
