import { test } from "node:test";
import assert from "node:assert/strict";
import { createWeeklyJournal } from "../weekly-coach.js";

test("Activity shows seven local dates and isolates attempts by learner", () => {
  let now = new Date(2026, 11, 5, 23, 59).getTime();
  const journal = createWeeklyJournal({ storage: null, clock: () => now });
  const task = { track: "html", lessonId: "html:0", stepId: "write" };
  const attempt = learner => journal.record(learner, task, "attempt", { passed: true });
  attempt("default");
  now = new Date(2026, 11, 6, 0, 0).getTime();
  attempt("default");
  now = new Date(2026, 11, 12, 12).getTime();
  journal.record("default", task, "hint");
  attempt("learner-b");
  assert.deepEqual(journal.activity("default").map(day => day.attempts), [1,0,0,0,0,0,0]);
  assert.deepEqual(journal.activity("learner-b").map(day => day.attempts), [0,0,0,0,0,0,1]);
});
