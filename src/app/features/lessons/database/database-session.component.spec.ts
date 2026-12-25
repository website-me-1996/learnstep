import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import databaseCourse from "../../../../../database-lessons.json";
import { parseCourseDocument } from "../../../shared/models/curriculum";
import { LEARNER_STORAGE } from "../../../core/services/learner-storage.service";
import { DatabaseSessionComponent } from "./database-session.component";

describe("Database lesson sessions", () => {
  const values = new Map<string,string>();
  const key = "learnstep-db-visual-v1:default:database-001-lesson";
  beforeEach(() => {
    values.clear();
    TestBed.configureTestingModule({ imports:[DatabaseSessionComponent], providers:[
      {provide:LEARNER_STORAGE,useValue:{
        getItem:(name:string) => values.get(name) ?? null,
        setItem:(name:string,value:string) => values.set(name,value)
      }}
    ] });
  });

  async function load() {
    const fixture = TestBed.createComponent(DatabaseSessionComponent);
    fixture.componentRef.setInput("order",0);
    fixture.componentRef.setInput("lesson",{id:"database-001-lesson",legacyId:"database:0",title:"",steps:[]});
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it("rejects a wrong option and restores a verified answer under the legacy key",async () => {
    const first = await load();
    const db = first.componentInstance;
    expect(first.nativeElement.querySelectorAll(".choice").length).toBeGreaterThan(1);
    await db.check(1);
    expect(db.done).toBe(false);
    expect(values.has("learnstep-stars-v1:default")).toBe(false);
    await db.check(0);
    expect(db.done).toBe(true);
    expect(JSON.parse(values.get("learnstep-stars-v1:default")!)).toEqual([JSON.stringify(["attempt","database","database:0","visual-decision"])]);
    expect(JSON.parse(values.get("learnstep-weekly-v1:default")!).map((item:{passed:boolean})=>item.passed)).toEqual([false,true]);
    expect(JSON.parse(values.get(key)!).answers.decision.state).toBe("correct");
    first.destroy();
    expect((await load()).componentInstance.done).toBe(true);
  });

  it("never replaces unreadable records",async () => {
    values.set(key,"{");
    const db = (await load()).componentInstance;
    await db.check(0);
    expect(db.storageError()).toBe(true);
    expect(values.get(key)).toBe("{");
  });

  it("does not overwrite another tab's session",async () => {
    const db = (await load()).componentInstance;
    values.set(key,'{"revision":1,"answers":{}}');
    await db.check(0);
    expect(db.storageError()).toBe(true);
    expect(values.get(key)).toBe('{"revision":1,"answers":{}}');
  });

  it("preserves unrecognized fields on updates",async () => {
    values.set(key,'{"revision":1,"meta":2,"answers":{"decision":{"future":4},"other":{"x":1}}}');
    const db = (await load()).componentInstance;
    await db.check(0);
    expect(JSON.parse(values.get(key)!)).toMatchObject({meta:2,answers:{decision:{future:4},other:{x:1}}});
  });
  it("only credits a verified session and restores completion once",async()=>{
    const fixture=await load();
    const db=fixture.componentInstance;
    await db.finish();
    expect(values.has("khotwa-v1")).toBe(false);
    await db.check(0);
    await db.finish();
    expect(db.completed()).toBe(true);
    fixture.destroy();
    const next=(await load()).componentInstance;
    expect(next.completed()).toBe(true);
    await next.finish();
    expect(JSON.parse(values.get("khotwa-v1")!)).toMatchObject({course:"database",databaseLesson:0,lessons:1,progress:2});
    expect(JSON.parse(values.get("khotwa-growth-v1")!).completed).toEqual(["database:0"]);
  });

  it("does not credit a revealed solution or stale data",async()=>{
    values.set(key,'{"revision":1,"answers":{"decision":{"state":"solution"}}}');
    const db=(await load()).componentInstance;
    await db.finish();
    expect(db.completed()).toBe(false);
    await db.check(0);
    values.set(key,'{"revision":1,"answers":{}}');
    await db.finish();
    expect(db.completed()).toBe(false);
    expect(values.has("khotwa-v1")).toBe(false);
  });

  it("renders interactive DBMS tables, Mermaid diagrams, and gates step completion on all quizzes with explanations", async () => {
    const course = parseCourseDocument(databaseCourse, "database");
    expect(course.totalLessons).toBe(134);

    const ch1Lesson1 = course.lessons.find(l => l.id === "dbms-ch01-l01")!;
    expect(ch1Lesson1).toBeTruthy();
    expect(ch1Lesson1.legacyId).toBe("database:124");
    expect(ch1Lesson1.steps).toHaveLength(8);

    const fixture = TestBed.createComponent(DatabaseSessionComponent);
    fixture.componentRef.setInput("order", 0);
    fixture.componentRef.setInput("lesson", ch1Lesson1);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const db = fixture.componentInstance;
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector(".dbms-diagram")).not.toBeNull();
    expect(root.querySelectorAll(".dbms-quiz-card")).toHaveLength(2);
    expect(db.done).toBe(false);

    // Move is blocked until all quizzes in step 1 are solved
    db.move(1);
    expect(db.session.cursor).toBe(0);

    // Answering only Q1 correctly keeps step incomplete and reveals explanation
    const q1 = db.scene.quizzes![0];
    const q2 = db.scene.quizzes![1];
    db.checkQuiz(0, q1.correct);
    fixture.detectChanges();
    expect(db.done).toBe(false);
    expect(root.querySelector(`[data-quiz-id="${q1.id}"] .quiz-explanation`)?.textContent).toContain(q1.explanation);
    db.move(1);
    expect(db.session.cursor).toBe(0);

    // Wrong answer on Q2 keeps step incomplete and shows explanation
    const wrongIdx = (q2.correct + 1) % q2.options.length;
    db.checkQuiz(1, wrongIdx);
    fixture.detectChanges();
    expect(db.done).toBe(false);
    expect(root.querySelector(`[data-quiz-id="${q2.id}"] .quiz-explanation.is-wrong`)?.textContent).toContain(q2.explanation);

    // Correct answer on Q2 completes step 1 and unlocks move(1)
    db.checkQuiz(1, q2.correct);
    fixture.detectChanges();
    expect(db.done).toBe(true);
    db.move(1);
    fixture.detectChanges();
    expect(db.session.cursor).toBe(1);

    // Step 2 has a Markdown table rendered via the native #grid table template
    expect(root.querySelector("table")).not.toBeNull();

    // Complete remaining steps and verify finish records completion under database:124
    for (let s = 1; s < ch1Lesson1.steps.length; s++) {
      expect(db.session.cursor).toBe(s);
      const quizzes = db.scene.quizzes!;
      quizzes.forEach((quiz, qi) => db.checkQuiz(qi, quiz.correct));
      expect(db.done).toBe(true);
      if (s < ch1Lesson1.steps.length - 1) db.move(1);
    }
    await db.finish();
    expect(db.completed()).toBe(true);
    expect(JSON.parse(values.get("khotwa-growth-v1")!).completed).toContain("database:124");
    fixture.destroy();

    // Verify subgraph diagram (dbms-ch01-l02 step 5), table + LR diagram (dbms-ch02-l07), and weak entity double-rect (dbms-ch03-l10)
    const ch1Lesson2 = course.lessons.find(l => l.id === "dbms-ch01-l02")!;
    const f2 = TestBed.createComponent(DatabaseSessionComponent);
    f2.componentRef.setInput("order", 1);
    f2.componentRef.setInput("lesson", ch1Lesson2);
    f2.detectChanges();
    await f2.whenStable();
    for (let s = 0; s < 4; s++) {
      f2.componentInstance.scene.quizzes!.forEach((quiz, qi) => f2.componentInstance.checkQuiz(qi, quiz.correct));
      f2.componentInstance.move(1);
    }
    f2.detectChanges();
    expect((f2.nativeElement as HTMLElement).querySelectorAll(".dbms-diagram-group")).toHaveLength(2);
    expect((f2.nativeElement as HTMLElement).querySelectorAll('[data-shape="cylinder"]').length).toBeGreaterThan(0);
    f2.destroy();

    const ch3Lesson10 = course.lessons.find(l => l.id === "dbms-ch03-l10")!;
    const f3 = TestBed.createComponent(DatabaseSessionComponent);
    f3.componentRef.setInput("order", 9);
    f3.componentRef.setInput("lesson", ch3Lesson10);
    f3.detectChanges();
    await f3.whenStable();
    for (let s = 0; s < 2; s++) {
      f3.componentInstance.scene.quizzes!.forEach((quiz, qi) => f3.componentInstance.checkQuiz(qi, quiz.correct));
      f3.componentInstance.move(1);
    }
    f3.detectChanges();
    expect((f3.nativeElement as HTMLElement).querySelector('[data-shape="double-rect"]')).not.toBeNull();
    f3.destroy();
  });
});
