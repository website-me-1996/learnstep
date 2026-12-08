import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createPreferences, defaultPreferences, preferencesKey } from "../site-preferences.js";
import { createStarLedger } from "../learner-rewards.js";
import { englishText } from "../site-locale-en.js";
import { glyphsIn, stripGlyphs } from "../site-icons.js";

function storage(entries = []) {
  const values = new Map(entries);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test("appearance settings validate stored choices and reset independently of learning progress", () => {
  const device = storage([[preferencesKey, JSON.stringify({ theme: "missing", font: "noto", size: "invalid", sound: false })], ["khotwa-v1", '{"lessons":4}']]);
  const prefs = createPreferences(device);
  assert.deepEqual(prefs.get(), { ...defaultPreferences, font: "noto", sound: false });
  assert.equal(prefs.set({ theme: "emerald", language: "en", size: "extra-large" }), true);
  assert.deepEqual(createPreferences(device).get(), { ...defaultPreferences, theme: "emerald", language: "en", font: "noto", size: "extra-large", sound: false });
  prefs.set(defaultPreferences);
  assert.deepEqual(createPreferences(device).get(), defaultPreferences);
  assert.equal(device.getItem("khotwa-v1"), '{"lessons":4}');
});

test("reviewing a checked step cannot earn another star, and learners have separate balances", () => {
  const device = storage();
  const context = { track: "js", lessonId: "js:0", stepId: "edit-1" };
  const rewards = createStarLedger(device);
  assert.equal(rewards.award("default", context, "attempt"), true);
  assert.equal(rewards.award("default", context, "attempt"), false);
  assert.equal(createStarLedger(device).award("default", context, "attempt"), false);
  assert.equal(rewards.count("learner-second"), 0);
  assert.equal(rewards.award("learner-second", context, "attempt"), true);
  assert.equal(rewards.award("default", { ...context, stepId: "" }, "attempt"), false);
  assert.equal(rewards.award("default", context, "hint"), false);
  assert.equal(rewards.count("default"), 1);
  assert.equal(rewards.count("learner-second"), 1);
});

test("the English catalog localizes interface counters and preserves unknown authored text", () => {
  assert.equal(englishText("إعدادات الموقع"), "Site settings");
  assert.equal(englishText("خطوة ٢ من ١١"), "Step 2 of 11");
  assert.equal(englishText("قواعد البيانات (SQL) · ١٢٤ موضوع"), "Databases (SQL) · 124 topics");
  assert.equal(englishText("٧٢٪"), "72%");
  assert.equal(englishText("هذه مسودتي للتجربة"), null);
});

test("interface emoji can be replaced as complete glyphs without stripping copyright or code punctuation", () => {
  assert.deepEqual(glyphsIn("🧪 تجربة حرة ⌨️").map(match => match[0]), ["🧪", "⌨️"]);
  assert.equal(stripGlyphs("© LearnStep <code> 2 + 3 ✓"), "© LearnStep <code> 2 + 3 ");
});
