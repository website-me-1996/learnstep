import { computed } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it } from "vitest";
import { LocalTutorService, weeklyInput, trustedWeeklyPlan } from "./local-tutor.service";
import { WeeklyAnalyticsService } from "./weekly-analytics.service";
import { diagnoseCodeAttempt } from "./native-code-diagnostics";
import { evaluateLearnerCoachProfile, CALIBRATION_TARGET_DAYS } from "./learner-model.service";
import { DAY } from "../../features/dashboard/learner-insights";
import type { LearnerWeeklyEvent } from "../../shared/models/learner-progress";
import type { Trial } from "../../features/adaptive/adaptive";

function summary() {
  const now = Date.now();
  return new WeeklyAnalyticsService().read([1, 2, 3, 4].map(i => ({
    kind: "attempt",
    at: now - i * 60000,
    track: "html",
    lessonId: "private-lesson",
    stepId: "private-step-" + i,
    passed: false,
    error: "syntax",
    concept: "private-note"
  })), now)!.summary;
}

afterEach(() => {
  localStorage.clear();
  TestBed.resetTestingModule();
});

describe("Learn Step Native Local Tutor", () => {
  it("starts ready immediately with 0 MB downloads and persists toggle and style preferences", () => {
    const tutor = TestBed.inject(LocalTutorService);
    expect(tutor.status()).toMatchObject({
      engine: "learnstep-native",
      enabled: true,
      state: "ready",
      styleMode: "auto",
      megabytes: 0
    });

    tutor.setStyleMode("visual");
    expect(tutor.status().styleMode).toBe("visual");
    expect(tutor.learnerProfile().activeStyle).toBe("visual");
    expect(tutor.learnerProfile().styleReason).toBe("manual");

    tutor.toggle(false);
    expect(tutor.status()).toMatchObject({ enabled: false, state: "off" });
    expect(localStorage.getItem("learnstep-local-tutor")).toBeNull();
    expect(localStorage.getItem("learnstep-tutor-profile")).toBeNull();
  });

  it("pinpoints exact code mistakes in Arabic and English across languages", () => {
    const htmlTypo = diagnoseCodeAttempt({
      profile: "default",
      track: "html",
      kind: "syntax",
      task: "Add a heading",
      userCode: "<h1>Hello</h2>",
      targetCode: "<h1>Hello</h1>"
    });
    expect(htmlTypo.detected).toBe(true);
    expect(htmlTypo.lineNumber).toBe(1);
    expect(htmlTypo.tier1[0]).toContain("١");
    expect(htmlTypo.tier1[1]).toContain("Line 1");

    const cssTypo = diagnoseCodeAttempt({
      profile: "default",
      track: "css",
      kind: "syntax",
      task: "Set text color",
      userCode: "p {\n  colr: red;\n}",
      targetCode: "p {\n  color: red;\n}"
    });
    expect(cssTypo.detected).toBe(true);
    expect(cssTypo.lineNumber).toBe(2);
    expect(cssTypo.tier1[0]).toContain("color");
    expect(cssTypo.tier1[1]).toContain("Line 2");

    const sqlDiff = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Select names ordered descending",
      userCode: "SELEC Name FROM Students;",
      targetCode: "SELECT Name FROM Students;"
    });
    expect(sqlDiff.detected).toBe(true);
    expect(sqlDiff.tier1[0]).toContain("SELECT");
    expect(sqlDiff.tier1[1]).toContain("Line 1");

    // Valid table identifier `Orders` (1 edit from SQL keyword `ORDER`) must NOT be flagged as a typo.
    const validOrders = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Filter orders above 100",
      userCode: "SELECT * FROM Orders WHERE Total > 50;",
      targetCode: "SELECT * FROM Orders WHERE Total > 100;"
    });
    expect(validOrders.kind).not.toBe("typo");
    expect(validOrders.tier1[0]).not.toContain("`ORDER`");

    // Uppercase SQL string literals like 'FRON' must NOT be treated as keyword typos.
    const quotedLiteral = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Filter by code",
      userCode: "SELECT * FROM Orders WHERE Code = 'FRON';",
      targetCode: "SELECT * FROM Orders WHERE Code = 'MAIN';"
    });
    expect(quotedLiteral.kind).not.toBe("typo");
    expect(quotedLiteral.tier1[0]).not.toContain("`FROM`");
  });

  it("tracks 14-day study calibration and unlocks proven style personalization after two weeks", () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0);

    // Day 3: still calibrating (below 14-day span & active-day threshold)
    const earlyEvents: LearnerWeeklyEvent[] = [
      { track: "js", lessonId: "js-23", stepId: "s1", concept: "for loop", at: now - 2 * DAY, kind: "attempt", passed: false, error: "output" },
      { track: "js", lessonId: "js-23", stepId: "s2", concept: "for loop", at: now - DAY, kind: "attempt", passed: true, error: null }
    ];
    const calibrating = evaluateLearnerCoachProfile({
      profileId: "default",
      weeklyEvents: earlyEvents,
      adaptiveTrials: [],
      coachOutcomes: [],
      styleMode: "auto",
      now
    });
    expect(calibrating.phase).toBe("calibrating");
    expect(calibrating.calibration.targetDays).toBe(CALIBRATION_TARGET_DAYS);
    expect(calibrating.calibration.readinessPercent).toBeLessThan(100);

    // 14-day real study evidence (span = 14 days, 6 active days, 12+ tasks) + visual outperforms steps
    const matureEvents: LearnerWeeklyEvent[] = [];
    const offsets = [13, 11, 9, 6, 3, 0];
    let idx = 0;
    for (const d of offsets) {
      for (let j = 0; j < 2; j++) {
        idx++;
        matureEvents.push({
          track: "js",
          lessonId: "js-23",
          stepId: "task-" + idx,
          concept: "for loop",
          at: now - d * DAY - j * 3600_000,
          kind: "attempt",
          passed: j === 1,
          error: j === 0 ? "output" : null
        });
      }
    }
    const trials: Trial[] = [
      { topic: "loop", method: "visual", ok: true, at: now - 10 * DAY, seed: 1 },
      { topic: "loop", method: "visual", ok: true, at: now - 8 * DAY, seed: 2 },
      { topic: "loop", method: "visual", ok: true, at: now - 4 * DAY, seed: 3 },
      { topic: "loop", method: "visual", ok: true, at: now - 2 * DAY, seed: 4 },
      { topic: "loop", method: "steps", ok: false, at: now - 9 * DAY, seed: 5 },
      { topic: "loop", method: "steps", ok: false, at: now - 6 * DAY, seed: 6 },
      { topic: "loop", method: "steps", ok: true, at: now - 3 * DAY, seed: 7 },
      { topic: "loop", method: "steps", ok: false, at: now - 1 * DAY, seed: 8 }
    ];

    const personalized = evaluateLearnerCoachProfile({
      profileId: "default",
      weeklyEvents: matureEvents,
      adaptiveTrials: trials,
      coachOutcomes: [],
      styleMode: "auto",
      now
    });
    expect(personalized.phase).toBe("personalized");
    expect(personalized.calibration.readinessPercent).toBe(100);
    expect(personalized.provenStyle).toBe("visual");
    expect(personalized.activeStyle).toBe("visual");
    expect(personalized.styleReason).toBe("proven");
    expect(personalized.styleStats.visual.rate).toBe(100);
    expect(personalized.styleStats.steps.rate).toBe(25);
  });

  it("records hint-to-recovery outcomes only for the exact hinted lesson-step identity", () => {
    const tutor = TestBed.inject(LocalTutorService);
    tutor.noteHintShown("default", "csharp", "Trace the execution", "steps", "csharp-01:trace");
    // Same generic prompt text on a different lesson must NOT consume the hinted step's outcome.
    tutor.noteAttemptResult("default", "csharp", "Trace the execution", false, "csharp-02:trace");
    expect(localStorage.getItem("learnstep-coach-profile-v1:default")).toBeNull();
    // Matching lesson:step key records the real recovery.
    tutor.noteAttemptResult("default", "csharp", "Trace the execution", true, "csharp-01:trace");
    const saved = JSON.parse(localStorage.getItem("learnstep-coach-profile-v1:default") || "[]");
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ track: "csharp", style: "steps", recovered: true });
  });

  it("keeps weekly plan recommendations bounded and independent of option order", () => {
    const coach = summary();
    const input = weeklyInput(coach);
    expect(input?.options).toHaveLength(3);
    expect(JSON.stringify(input)).not.toContain("private-");
    expect(weeklyInput({ ...coach, plan: [] })).toBeNull();
    expect(weeklyInput({ ...coach, enough: false })).toBeNull();

    const selected = trustedWeeklyPlan(coach);
    expect(selected).not.toBeNull();
    expect(trustedWeeklyPlan({ ...coach, plan: [...coach.plan].reverse() })?.id).toBe(selected?.id);
    const tutor = TestBed.inject(LocalTutorService);
    expect(tutor.choose(coach)?.id).toBe(selected?.id);
    tutor.toggle(false);
    expect(tutor.choose(coach)).toBeNull();
  });

  it("re-evaluates diagnoseAttempt reactively inside computed() when tutor style or profile updates", () => {
    const tutor = TestBed.inject(LocalTutorService);
    const attempt = {
      profile: "default",
      track: "js",
      kind: "output",
      task: "Fix loop",
      userCode: "for (let i = 0; i <= items.length; i++) {}"
    };
    const activeStyle = computed(() => tutor.diagnoseAttempt(attempt).style);
    tutor.setStyleMode("visual");
    expect(activeStyle()).toBe("visual");
    tutor.setStyleMode("steps");
    expect(activeStyle()).toBe("steps");
    tutor.refreshProfile();
    expect(activeStyle()).toBe("steps");
  });
});
