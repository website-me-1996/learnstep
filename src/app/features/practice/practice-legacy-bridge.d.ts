declare module "*practice-ui.js" {}
declare module "*guided-web.js" {}

interface Window {
  LearnerProfiles?: {
    active(): { id: string; name: string };
  };
  LearnStepPracticeWorkerFactory?: () => Worker;
  navigateLearningView?: (view: string, fragment?: string) => void;
}
