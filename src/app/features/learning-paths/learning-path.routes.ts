import { Routes } from "@angular/router";

export const LEARNING_PATH_ROUTES: Routes = [
  {
    path: "",
    pathMatch: "full",
    loadComponent: () =>
      import("./learning-paths-page.component").then(module => module.LearningPathsPageComponent)
  },
  {
    path: ":track",
    loadComponent: () =>
      import("./track-lessons-page.component").then(module => module.TrackLessonsPageComponent)
  },
  {
    path: ":track/:lessonId",
    canDeactivate: [(page: {canLeave(): boolean | Promise<boolean>}) => page.canLeave()],
    loadComponent: () =>
      import("../lessons/lesson-reading-page.component").then(module => module.LessonReadingPageComponent)
  }
];
