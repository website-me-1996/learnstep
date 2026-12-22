import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { FocusAiService } from "../../../core/services/focus-ai.service";
import { GhostTypingPadComponent, buildGhostCharTokens } from "./ghost-typing-pad.component";

describe("buildGhostCharTokens", () => {
  it("classifies correct, wrong, cursor, pending, and overflow chars", () => {
    const tokens = buildGhostCharTokens("leX", "let x");
    expect(tokens.map(t => t.state)).toEqual([
      "correct",
      "correct",
      "wrong",
      "cursor",
      "pending"
    ]);
    expect(tokens.map(t => t.char).join("")).toBe("let x");

    const overflow = buildGhostCharTokens("abc!!", "abc");
    expect(overflow.map(t => t.state)).toEqual([
      "correct",
      "correct",
      "correct",
      "wrong",
      "wrong"
    ]);
  });

  it("normalizes CRLF line endings", () => {
    const tokens = buildGhostCharTokens("a\r\nb", "a\nb");
    expect(tokens.every(t => t.state === "correct")).toBe(true);
  });
});

describe("GhostTypingPadComponent", () => {
  let focusAi: FocusAiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [GhostTypingPadComponent] });
    focusAi = TestBed.inject(FocusAiService);
    focusAi.resetForLesson("ghost-test");
  });

  it("tracks progress, records deltas, resets, emits applied at 100%, and clears when target changes", () => {
    const fixture = TestBed.createComponent(GhostTypingPadComponent);
    const comp = fixture.componentInstance;
    fixture.componentRef.setInput("target", "const x = 1;");
    fixture.componentRef.setInput("label", "app.ts");
    fixture.detectChanges();

    const emitted: string[] = [];
    comp.applied.subscribe(value => emitted.push(value));

    const textarea = fixture.nativeElement.querySelector("textarea.ghost-input") as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();

    textarea.value = "const ";
    textarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();

    expect(comp.match().pct).toBe(50);
    expect(focusAi.ghostMatchPct()).toBe(50);
    expect(focusAi.keystrokes()).toBe(6);
    expect(fixture.nativeElement.querySelector(".ghost-btn-apply")).toBeNull();

    textarea.value = "const x = 1;";
    textarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();

    expect(comp.match().isComplete).toBe(true);
    expect(comp.match().pct).toBe(100);
    const applyBtn = fixture.nativeElement.querySelector(".ghost-btn-apply") as HTMLButtonElement;
    expect(applyBtn).toBeTruthy();
    applyBtn.click();
    expect(emitted).toEqual(["const x = 1;"]);

    comp.reset();
    fixture.detectChanges();
    expect(comp.typed()).toBe("");
    expect(comp.match().pct).toBe(0);

    comp.onInput("const");
    fixture.componentRef.setInput("target", "let y = 2;");
    fixture.detectChanges();
    expect(comp.typed()).toBe("");
  });
});
