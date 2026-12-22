import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { FocusAiService } from "./focus-ai.service";

describe("FocusAiService", () => {
  let service: FocusAiService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FocusAiService);
    service.resetForLesson("lesson-test-1");
  });

  describe("recordEditorDelta", () => {
    it("accumulates inserted and deleted counts, computes backspaceRatio, and clamps negative inputs", () => {
      service.recordEditorDelta(10, 0);
      expect(service.keystrokes()).toBe(10);
      expect(service.backspaceRatio()).toBe(0);

      service.recordEditorDelta(5, 5);
      expect(service.keystrokes()).toBe(20);
      expect(service.backspaceRatio()).toBe(25);

      service.recordEditorDelta(-4, -9);
      expect(service.keystrokes()).toBe(20);
      expect(service.backspaceRatio()).toBe(25);
    });
  });

  describe("consumeShieldOnReferenceOpen", () => {
    it("does nothing when curtain is inactive or while peeking", () => {
      expect(service.shieldsRemaining()).toBe(3);

      service.consumeShieldOnReferenceOpen();
      expect(service.shieldsRemaining()).toBe(3);

      service.toggleCurtain();
      expect(service.curtainActive()).toBe(true);

      service.triggerPeek(5000);
      expect(service.peeking()).toBe(true);

      service.consumeShieldOnReferenceOpen();
      expect(service.shieldsRemaining()).toBe(3);
    });

    it("decrements shields remaining down to 0 when curtain is active and not peeking", () => {
      service.toggleCurtain();
      expect(service.curtainActive()).toBe(true);
      expect(service.peeking()).toBe(false);

      service.consumeShieldOnReferenceOpen();
      expect(service.shieldsRemaining()).toBe(2);

      service.consumeShieldOnReferenceOpen();
      expect(service.shieldsRemaining()).toBe(1);

      service.consumeShieldOnReferenceOpen();
      expect(service.shieldsRemaining()).toBe(0);

      service.consumeShieldOnReferenceOpen();
      expect(service.shieldsRemaining()).toBe(0);
    });
  });

  describe("clearRescue", () => {
    it("clears an active rescue triggered by a failed syntax attempt", () => {
      service.recordEditorDelta(12, 10);
      const result = service.onFailedAttempt('const msg = "Hello ${name}";', {
        id: "js-1",
        trackKey: "js",
        title: "Template literals",
        task: "Greet the user"
      });

      expect(result.trigger).toBe(true);
      expect(service.activeRescue()).not.toBeNull();

      service.clearRescue();
      expect(service.activeRescue()).toBeNull();
    });
  });
});
