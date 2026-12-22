import { describe, expect, it } from "vitest";
import {
  FocusLessonMeta,
  LessonMasteryRecord,
  OCULAR_BLINK_MASK_MS,
  OCULAR_DWELL_GATE_MS,
  SENTINEL_COOLDOWN_MS,
  analyzeMasteryAndRecommend,
  calibrateEditorZone,
  calibrateQuestionZone,
  createOcularZoneTracker,
  createSyntaxSentinel,
  diagnoseErrorRootCause,
  evaluateSyntaxSentinel,
  stepOcularZoneTracker
} from "./index";

describe("Focus AI pure engines", () => {
  describe("diagnoseErrorRootCause", () => {
    const jsLesson: FocusLessonMeta = {
      id: "js-1",
      trackKey: "js",
      title: "Templates & Array Chains",
      task: "اطبع رسالة ترحيب أو اقبل 50 أو أكثر (>= 50)"
    };

    it("detects hardcoding a declared variable's literal value", () => {
      const code = `const userName = "Ali";\nconst msg = "Hello Ali";`;
      const result = diagnoseErrorRootCause(code, jsLesson);
      expect(result.category).toBe("تثبيت قيمة بدل متغير (Hardcoding)");
    });

    it("detects template literal interpolation inside regular quotes instead of backticks", () => {
      const code = `const name = "Sara";\nconst msg = "Hello \${name}";`;
      const result = diagnoseErrorRootCause(code, jsLesson);
      expect(result.category).toBe("خطأ علامات تنصيص (Backticks)");
    });

    it("detects accidental nesting of .map inside .filter", () => {
      const code = `const out = scores.filter(s => s >= 50 && scores.map(x => x * 2));`;
      const result = diagnoseErrorRootCause(code, jsLesson);
      expect(result.category).toBe("خطأ تداخل (Nesting)");
    });

    it("detects boundary misread (> instead of >=)", () => {
      const code = `const pass = scores.filter(s => s > 50);`;
      const result = diagnoseErrorRootCause(code, jsLesson);
      expect(result.category).toBe("تفصيلة شرطية (عدم انتباه)");
    });
  });

  describe("evaluateSyntaxSentinel", () => {
    const category = "خطأ علامات تنصيص (Backticks)";

    it("ignores low-effort attempts with fewer than 8 keystrokes", () => {
      const sentinel = createSyntaxSentinel();
      const res = evaluateSyntaxSentinel(sentinel, {
        category,
        keystrokes: 7,
        backspaceRatio: 50,
        nowMs: 1000
      });
      expect(res.trigger).toBe(false);
      expect(res.reason).toBe("low_effort_guard");
    });

    it("ignores a single accidental typo with normal backspace ratio", () => {
      const sentinel = createSyntaxSentinel();
      const res = evaluateSyntaxSentinel(sentinel, {
        category,
        keystrokes: 20,
        backspaceRatio: 15,
        nowMs: 1000
      });
      expect(res.trigger).toBe(false);
      expect(res.reason).toBe("single_typo_ignored");
    });

    it("triggers on repeated same-category error (>= 2) and respects 90s cooldown", () => {
      const sentinel = createSyntaxSentinel();
      const first = evaluateSyntaxSentinel(sentinel, {
        category,
        keystrokes: 20,
        backspaceRatio: 10,
        nowMs: 1000
      });
      expect(first.trigger).toBe(false);

      const second = evaluateSyntaxSentinel(sentinel, {
        category,
        keystrokes: 25,
        backspaceRatio: 10,
        nowMs: 5000
      });
      expect(second.trigger).toBe(true);

      const duringCooldown = evaluateSyntaxSentinel(sentinel, {
        category,
        keystrokes: 30,
        backspaceRatio: 60,
        nowMs: 5000 + SENTINEL_COOLDOWN_MS - 1
      });
      expect(duringCooldown.trigger).toBe(false);
      expect(duringCooldown.reason).toBe("cooldown");

      const afterCooldown = evaluateSyntaxSentinel(sentinel, {
        category,
        keystrokes: 35,
        backspaceRatio: 60,
        nowMs: 5000 + SENTINEL_COOLDOWN_MS + 10
      });
      expect(afterCooldown.trigger).toBe(true);
    });

    it("triggers on a single syntax error paired with >= 40% backspace ratio", () => {
      const sentinel = createSyntaxSentinel();
      const res = evaluateSyntaxSentinel(sentinel, {
        category: "خطأ سنتكس (أقواس)",
        keystrokes: 18,
        backspaceRatio: 40,
        nowMs: 1000
      });
      expect(res.trigger).toBe(true);
    });
  });

  describe("stepOcularZoneTracker", () => {
    it("masks samples during and within ±250ms of a blink", () => {
      const tracker = createOcularZoneTracker();
      calibrateQuestionZone(tracker, 0.2, 0);
      calibrateEditorZone(tracker, 0.8, 0);

      const blink = stepOcularZoneTracker(tracker, {
        irisY: 0.2,
        headPitch: 0,
        isBlinking: true,
        nowMs: 1000
      });
      expect(blink.event).toBe("blink_masked");

      const masked = stepOcularZoneTracker(tracker, {
        irisY: 0.8,
        headPitch: 0,
        isBlinking: false,
        nowMs: 1000 + OCULAR_BLINK_MASK_MS - 10
      });
      expect(masked.event).toBe("blink_masked");
    });

    it("ignores micro-glances (< 600ms) and counts genuine editor -> question regressions (>= 600ms)", () => {
      const tracker = createOcularZoneTracker();
      calibrateQuestionZone(tracker, 0.2, 0);
      calibrateEditorZone(tracker, 0.8, 0);

      // Establish stable editor fixation
      stepOcularZoneTracker(tracker, { irisY: 0.8, headPitch: 0, isBlinking: false, nowMs: 1000 });
      const editorStable = stepOcularZoneTracker(tracker, {
        irisY: 0.8,
        headPitch: 0,
        isBlinking: false,
        nowMs: 1000 + OCULAR_DWELL_GATE_MS + 50
      });
      expect(editorStable.zone).toBe("editor");

      // Short micro-glance to question (< 600ms)
      stepOcularZoneTracker(tracker, { irisY: 0.2, headPitch: 0, isBlinking: false, nowMs: 2000 });
      stepOcularZoneTracker(tracker, { irisY: 0.2, headPitch: 0, isBlinking: false, nowMs: 2300 });
      stepOcularZoneTracker(tracker, { irisY: 0.8, headPitch: 0, isBlinking: false, nowMs: 2400 });
      expect(tracker.verifiedReReads).toBe(0);
      expect(tracker.ignoredMicroGlances).toBeGreaterThanOrEqual(1);

      // Re-stabilize on editor
      stepOcularZoneTracker(tracker, { irisY: 0.8, headPitch: 0, isBlinking: false, nowMs: 3100 });

      // Genuine sustained re-read on question (>= 600ms)
      stepOcularZoneTracker(tracker, { irisY: 0.2, headPitch: 0, isBlinking: false, nowMs: 5000 });
      const reread = stepOcularZoneTracker(tracker, {
        irisY: 0.2,
        headPitch: 0,
        isBlinking: false,
        nowMs: 5000 + OCULAR_DWELL_GATE_MS + 20
      });
      expect(reread.event).toBe("verified_reread");
      expect(reread.zone).toBe("question");
      expect(tracker.verifiedReReads).toBe(1);
    });
  });

  describe("analyzeMasteryAndRecommend", () => {
    it("detects a prerequisite gap across all 6 tracks", () => {
      const makeLesson = (track: string, n: number): FocusLessonMeta => ({
        id: `${track}-${n}`,
        trackKey: track,
        title: `${track.toUpperCase()} Lesson ${n}`,
        task: `Task ${n}`
      });

      const curriculumByTrack: Record<string, FocusLessonMeta[]> = {
        html: [makeLesson("html", 1), makeLesson("html", 2)],
        css: [makeLesson("css", 1), makeLesson("css", 2)],
        js: [makeLesson("js", 1), makeLesson("js", 2), makeLesson("js", 3)],
        database: [makeLesson("database", 1), makeLesson("database", 2)],
        angular: [makeLesson("angular", 1), makeLesson("angular", 2)],
        csharp: [makeLesson("csharp", 1), makeLesson("csharp", 2)]
      };

      const historyMap: Record<string, LessonMasteryRecord> = {
        "html-1": { solved: true, opened: true },
        "html-2": { solved: true, opened: true },
        "css-1": { solved: true, opened: true },
        "js-1": { solved: true, opened: true },
        // js-2 skipped while learner is on js-3 -> prerequisite gap
        "js-3": { opened: true }
      };

      const result = analyzeMasteryAndRecommend(historyMap, curriculumByTrack, "js", 2);
      expect(result.stats.total).toBe(13);
      expect(result.recommendation?.track).toBe("js");
      expect(result.recommendation?.lesson.id).toBe("js-2");
      expect(result.reason).toContain("فجوة تأسيسية");
    });
  });
});
