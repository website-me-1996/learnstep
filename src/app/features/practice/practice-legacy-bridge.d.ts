declare module "*practice-ui.js" {}

interface Window {
  LearnerProfiles?: {
    active(): { id: string; name: string };
  };
  LearnStepPracticeWorkerFactory?: () => Worker;
  navigateLearningView?: (view: string, fragment?: string) => void;
}
