import test from "node:test";
import assert from "node:assert/strict";
import worker, { LearnerProgress } from "../sync-worker.js";
import { makeLinkCode, createSyncClient, readLinkCode } from "../progress-sync-client.js";
import { mergeProgress, createProgressStore } from "../progress-sync-data.js";
import { effectiveAppearance } from "../site-preferences.js";
import { createCurriculumLocale, lessonLocaleKey } from "../curriculum-language.js";

function memory() {
  const values = new Map();
  const api = {
    async get(key) { return values.get(key); },
    async put(key, data) { values.set(key, data); },
    async delete(key) { values.delete(key); }
  };
  let latest = Promise.resolve();
  return {
    ...api,
    transaction(callback) {
      const current = latest.then(() => callback(api));
      latest = current.catch(() => {});
      return current;
    }
  };
}

const star = JSON.stringify(["attempt", "html", "html:0", "build"]);

test("sync merges progress from two devices with revisions and keeps encrypted bytes at rest", async () => {
  const objects = new Map();
  const bindings = {
    LEARNER_PROGRESS: {
      idFromName: token => token,
      get(token) {
        if (!objects.has(token)) objects.set(token, new LearnerProgress({ storage: memory() }));
        return objects.get(token);
      }
    }
  };
  const received = [];
  const fetcher = async (path, options) => {
    received.push(options);
    return worker.fetch(new Request("https://learn-step.dev" + path, options), bindings);
  };
  const code = makeLinkCode();
  assert.equal(readLinkCode(" " + code + " "), code);
  const first = await createSyncClient(code, fetcher);
  const second = await createSyncClient(code, fetcher);
  await assert.rejects(second.sync({}, { join: true }), /code_not_found/);
  await first.sync({ growth: { completed: ["html-1"], drafts: { "html:0": "unsent-private-draft" } }, stars: [star] });
  await Promise.all([
    first.sync({ growth: { completed: ["css:1"] } }),
    second.sync({ growth: { completed: ["js:3"] }, angular: { completed: ["ts-intro"] } }, { join: true })
  ]);
  const latest = await first.sync({});
  assert.deepEqual(latest.progress.growth.completed, ["css:1", "html:0", "js:3"]);
  assert.deepEqual(latest.progress.angular.completed, ["ts-intro"]);
  assert.deepEqual(latest.progress.stars, [star]);
  const wire = JSON.stringify(received);
  for (const secret of [code, "unsent-private-draft", "html:0", star]) assert.ok(!wire.includes(secret));
  assert.equal(objects.size, 1);
  const unlinked = await createSyncClient(makeLinkCode(), fetcher);
  await assert.rejects(unlinked.sync({}, { join: true }), /code_not_found/);
});

test("import preserves local drafts and chooses latest C# curriculum revision", async () => {
  const values = new Map([
    ["state", JSON.stringify({ statsVersion: 2, lessons: 3, htmlCode: "<p>Draft</p>" })],
    ["growth", JSON.stringify({ completed: ["html:0"], drafts: { "html:1": "draft" }, lessonFlow: { "html:1": { current: 2, unlocked: 3 } } })],
    ["steplearn-csharp-v1:default", JSON.stringify({ version: 1, lessons: { print: {
      revision: 1, furthest: 3, completed: true, drafts: { edit: "keep this" }
    } } })]
  ]);
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const store = createProgressStore({ storage, keys: { state: "state", growth: "growth" }, profileId: "default" });
  const input = {
    state: { lessons: 1 }, growth: { completed: ["css:1"], lessonFlow: { "html:1": { current: 4, unlocked: 4 } } },
    csharp: { lessons: { print: { revision: 2, furthest: 2, verified: { edit: true } } } }
  };
  assert.equal(await store.apply(input, () => false), false);
  assert.equal(await store.apply(input, () => true), true);
  const saved = await store.snapshot();
  assert.deepEqual(saved.growth.completed, ["css:1", "html:0"]);
  assert.equal(saved.state.lessons, 3);
  assert.equal(saved.csharp.lessons.print.revision, 2);
  assert.equal(saved.growth.lessonFlow["html:1"].unlocked, 4);
  assert.equal(JSON.parse(values.get("state")).htmlCode, "<p>Draft</p>");
  assert.equal(JSON.parse(values.get("growth")).drafts["html:1"], "draft");
  assert.equal(JSON.parse(values.get("steplearn-csharp-v1:default")).lessons.print.drafts.edit, "keep this");
  assert.deepEqual(mergeProgress(saved, input), saved);
});

test("appearance unlocks use the active learner's star count", () => {
  const selection = { theme: "violet", font: "plex" };
  assert.equal(effectiveAppearance(selection, 4).theme, "classic");
  assert.equal(effectiveAppearance(selection, 5).theme, "violet");
  assert.equal(effectiveAppearance(selection, 5).font, "cairo");
  assert.equal(effectiveAppearance(selection, 6).font, "plex");
});

test("the English pack is requested once and includes plain and inline-code versions of a step", async () => {
  const source = "بدّل `color` وشغّل.";
  const translation = "Change `color` and run it.";
  let requests = 0;
  const locale = createCurriculumLocale(async path => {
    assert.equal(path, "/i18n/en/css.json");
    requests++;
    return Response.json({ version: 1, strings: { [lessonLocaleKey(source)]: translation } });
  });
  await Promise.all([locale.load("css"), locale.load("css")]);
  assert.equal(locale.translate("بدّل color  وشغّل."), translation);
  assert.equal(locale.translate("مسودة المتعلّم"), null);
  assert.equal(requests, 1);
});
