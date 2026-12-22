/**
 * Learn Step Focus AI — Core Domain Types (Framework-Agnostic TypeScript)
 * 100% local in-browser processing (0 MB server upload).
 */

export type TrackKey = 'html' | 'css' | 'js' | 'sql' | 'angular' | 'csharp' | string;

export interface FocusLessonMeta {
  id: string;
  trackKey: TrackKey;
  title: string;
  task: string;
  syntaxBlueprint?: string;
  solutionCode?: string;
}

export interface ErrorDiagnosis {
  category:
    | 'خطأ سنتكس (أقواس)'
    | 'تثبيت قيمة بدل متغير (Hardcoding)'
    | 'خطأ علامات تنصيص (Backticks)'
    | 'خطأ تداخل (Nesting)'
    | 'نسيان السهم =>'
    | 'تفصيلة شرطية (عدم انتباه)'
    | 'سنتكس Async/Await'
    | 'خاصية ناقصة (CSS)'
    | 'خطأ وسم (HTML)'
    | 'تعارض مع المطلوب';
  message: string;
  likelyCause: string;
}

export interface SyntaxSentinelState {
  categoryCounts: Record<string, number>;
  lastTriggerMs: number;
  ignoredSingleTypos: number;
}

export interface SyntaxSentinelEvent {
  category: string;
  keystrokes: number;
  backspaceRatio: number;
  nowMs: number;
}

export interface SyntaxSentinelResult {
  trigger: boolean;
  reason?: 'non_syntax' | 'cooldown' | 'low_effort_guard' | 'single_typo_ignored';
  category?: string;
  message?: string;
}

export interface MicroDrillRound {
  prompt: string;
  shape: string;
  rx: RegExp;
}

export type OcularZone = 'uncalibrated' | 'question' | 'editor' | 'transition';

export interface OcularZoneTrackerState {
  calTopY: number | null;
  calBottomY: number | null;
  calTopPitch: number;
  calBottomPitch: number;
  currentZone: OcularZone;
  lastStableZone: OcularZone | null;
  candidateZone: OcularZone | null;
  candidateSinceMs: number;
  lastBlinkMs: number;
  lastRegressionMs: number;
  verifiedReReads: number;
  ignoredMicroGlances: number;
  dwellMs: number;
}

export interface OcularSample {
  irisY: number | null;
  headPitch: number;
  isBlinking: boolean;
  nowMs: number;
}

export interface OcularStepResult {
  event: 'uncalibrated' | 'blink_masked' | 'no_iris' | 'transition' | 'verified_reread' | 'stable';
  zone: OcularZone;
  dwellMs: number;
}

export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
}

export interface CameraSignalState {
  blinkState: boolean;
  blinkTimes: number[];
  offscreenFrames: number;
  furrowFrames: number;
  cooldownUntilMs: number;
  gracePeriodSec: number;
  postureNotified: boolean;
}

export interface CameraSignalOutput {
  blinkRatePerMin: number;
  isBlinking: boolean;
  focusPct: number;
  furrowPct: number;
  pitchDeg: number;
  irisY: number | null;
  intervention: 'none' | 'mind_wander' | 'overload' | 'posture';
}

export interface ImplicitSignals {
  failedRuns: number;
  hintsUsed: number;
  sameErrorStreak: number;
  abandonedAttempts: number;
  reReadCount: number;
  backspaceRatio: number;
  scrollRoamingScore: number;
  fastSkip?: boolean;
  charsTypedSinceRun?: number;
  tabSwitchCount: number;
  idleSec: number;
  camFurrow?: number;
  camGazeOff?: number;
}

export type CognitiveStateCode = 'flow' | 'overload' | 'boredom' | 'external';

export interface ImplicitRootCauseResult {
  code: CognitiveStateCode;
  confidence: number;
  title: string;
  reason: string;
  intervention: string;
  scores: {
    flow: number;
    wheelSpin: number;
    boredom: number;
    distraction: number;
  };
}

export interface ClassifierInput {
  scrollRoaming: number;
  backtracks: number;
  backspaceRatio: number;
  failedRuns: number;
  tabSwitches: number;
  browFurrow?: number;
  gazeOffPct?: number;
  deliberateBias?: number;
  spontaneousBias?: number;
  fastSkip?: boolean;
}

export interface ClassifierOutput {
  state: CognitiveStateCode;
  boredomPct: number;
  overloadPct: number;
  externalPct: number;
}

export interface LessonMasteryRecord {
  opened?: boolean;
  solved?: boolean;
  attempts?: number;
  scaffoldUsed?: boolean;
}

export interface MasteryTarget {
  track: TrackKey;
  idx: number;
  lesson: FocusLessonMeta;
}

export interface MasteryAnalysisResult {
  stats: {
    total: number;
    solved: number;
    solvedFree: number;
    solvedScaffold: number;
    neglected: number;
    struggled: number;
    unseen: number;
  };
  masteryPct: number;
  recommendation: MasteryTarget | null;
  reason: string;
  neglectedList: MasteryTarget[];
  struggledList: MasteryTarget[];
  reviewFreeList: MasteryTarget[];
}
