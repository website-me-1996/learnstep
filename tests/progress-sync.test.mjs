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

test("sync snapshots and imports stay scoped to the requested learner profile", async () => {
  const firstProfile = "learner-sync-a";
  const secondProfile = "learner-sync-b";
  const firstStateKey = `khotwa-learner:${firstProfile}:state`;
  const firstGrowthKey = `khotwa-learner:${firstProfile}:growth`;
  const secondStateKey = `khotwa-learner:${secondProfile}:state`;
  const secondGrowthKey = `khotwa-learner:${secondProfile}:growth`;
  const secondStarsKey = `learnstep-stars-v1:${secondProfile}`;
  const secondWeekKey = `learnstep-weekly-v1:${secondProfile}`;
  const secondCsharpKey = `steplearn-csharp-v1:${secondProfile}`;
  const values = new Map([
    [firstStateKey, JSON.stringify({ statsVersion: 2, lessons: 5, htmlCode: "profile A draft" })],
    [firstGrowthKey, JSON.stringify({ completed: ["html:0"], drafts: { "html:0": "profile A local draft" }, custom: "preserve A" })],
    [`learnstep-stars-v1:${firstProfile}`, JSON.stringify([star])],
    [`steplearn-csharp-v1:${firstProfile}`, JSON.stringify({ version: 1, lessons: { print: { revision: 1, furthest: 1, drafts: { edit: "local C#" } } } })],
    [secondStateKey, JSON.stringify({ statsVersion: 2, lessons: 2, htmlCode: "profile B draft" })],
    [secondGrowthKey, JSON.stringify({ completed: ["js:0"], custom: "preserve B" })],
    [secondStarsKey, JSON.stringify([JSON.stringify(["attempt", "css", "css:0", "step"])])],
    [secondWeekKey, JSON.stringify([])],
    [secondCsharpKey, JSON.stringify({ version: 1, lessons: { other: { revision: 1, drafts: { edit: "profile B C#" } } } })]
  ]);
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
  const store = createProgressStore({
    storage,
    keys: { state: firstStateKey, growth: firstGrowthKey },
    profileId: firstProfile
  });
  const snapshot = await store.snapshot();

  assert.equal(snapshot.state.lessons, 5);
  assert.deepEqual(snapshot.growth.completed, ["html:0"]);
  assert.deepEqual(snapshot.stars, [star]);
  assert.equal(snapshot.csharp.lessons.print.furthest, 1);
  assert.equal(await store.apply({
    ...snapshot,
    state: { ...snapshot.state, lessons: 9 },
    growth: { ...snapshot.growth, completed: [...snapshot.growth.completed, "css:0"] }
  }, () => true), true);

  assert.equal(JSON.parse(values.get(firstStateKey)).lessons, 9);
  assert.equal(JSON.parse(values.get(firstStateKey)).htmlCode, "profile A draft");
  assert.deepEqual(JSON.parse(values.get(firstGrowthKey)).completed, ["css:0", "html:0"]);
  assert.equal(JSON.parse(values.get(firstGrowthKey)).drafts["html:0"], "profile A local draft");
  assert.equal(JSON.parse(values.get(firstGrowthKey)).custom, "preserve A");
  assert.equal(values.get(secondStateKey), JSON.stringify({ statsVersion: 2, lessons: 2, htmlCode: "profile B draft" }));
  assert.equal(values.get(secondGrowthKey), JSON.stringify({ completed: ["js:0"], custom: "preserve B" }));
  assert.equal(values.get(secondStarsKey), JSON.stringify([JSON.stringify(["attempt", "css", "css:0", "step"])]));
  assert.equal(values.get(secondWeekKey), JSON.stringify([]));
  assert.equal(values.get(secondCsharpKey), JSON.stringify({ version: 1, lessons: { other: { revision: 1, drafts: { edit: "profile B C#" } } } }));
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

test("encrypted sync merges adaptive trials across devices, deduplicates by topic/seed, and stays profile-scoped", async () => {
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
  const fetcher = (path, options) => worker.fetch(new Request("https://learn-step.dev" + path, options), bindings);
  const now = Date.now();
  const t1 = { topic: "signal", method: "visual", ok: true, at: now - 120_000, seed: 17 };
  const t1Dup = { topic: "signal", method: "steps", ok: false, at: now - 60_000, seed: 17 };
  const t2 = { topic: "flexgrid", method: "steps", ok: true, at: now - 30_000, seed: 42 };
  const expired = { topic: "loop", method: "visual", ok: true, at: now - 29 * 86_400_000, seed: 5 };
  const invalid = { topic: "not-a-topic", method: "visual", ok: true, at: now - 10_000, seed: 1 };

  const code = makeLinkCode();
  const deviceA = await createSyncClient(code, fetcher);
  const deviceB = await createSyncClient(code, fetcher);
  await deviceA.sync({ adaptive: [t1, expired, invalid] });
  await deviceB.sync({ adaptive: [t1Dup, t2] }, { join: true });
  const merged = await deviceA.sync({});
  assert.deepEqual(merged.progress.adaptive, [t1, t2]);

  const values = new Map([
    ["learnstep-adaptive-v1:learner-a", JSON.stringify([t1])],
    ["learnstep-adaptive-v1:learner-b", JSON.stringify([{ topic: "box", method: "visual", ok: false, at: now - 5_000, seed: 7 }])]
  ]);
  const storage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
  const storeA = createProgressStore({ storage, keys: { state: "khotwa-learner:learner-a:state", growth: "khotwa-learner:learner-a:growth" }, profileId: "learner-a" });
  assert.deepEqual((await storeA.snapshot()).adaptive, [t1]);
  assert.equal(await storeA.apply(merged.progress, () => true), true);
  assert.deepEqual(JSON.parse(values.get("learnstep-adaptive-v1:learner-a")), [t1, t2]);
  assert.deepEqual(JSON.parse(values.get("learnstep-adaptive-v1:learner-b")), [{ topic: "box", method: "visual", ok: false, at: now - 5_000, seed: 7 }]);
});
