import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import {syncPublicCurriculum} from "./sync-public-curriculum.mjs";
await syncPublicCurriculum();

const tracks = ["html", "css", "js", "database", "angular", "csharp"];
const entries = [];
const completionTracks = [];

function lessonLocaleKey(source) {
  let first = 2166136261;
  let second = 2246822507;
  const plain = source.replaceAll("`", "").replace(/\s+/g, " ").trim();
  for (const character of plain) {
    const code = character.codePointAt(0);
    first = Math.imul(first ^ code, 16777619) >>> 0;
    second = Math.imul(second ^ code, 3266489917) >>> 0;
  }
  return first.toString(16).padStart(8, "0") + second.toString(16).padStart(8, "0");
}

for (const track of tracks) {
  const file = `${track}-lessons.json`;
  const source = JSON.parse(await readFile(file, "utf8"));
  const published = JSON.parse(await readFile(`public/${file}`, "utf8"));
  const locale = JSON.parse(await readFile(`public/i18n/en/${track}.json`, "utf8"));
  assert.deepEqual(published, source, `${file} has conflicting root and public copies`);
  assert.equal(locale.version, 1, `${track} English curriculum pack has an unsupported version`);
  assert.ok(locale.strings && typeof locale.strings === "object", `${track} English curriculum pack is invalid`);
  assert.equal(source.track, track, `${file} declares an unexpected track`);
  assert.equal(source.totalLessons, source.lessons?.length, `${file} has an inconsistent lesson count`);
  assert.ok(source.title && source.description, `${file} is missing course metadata`);
  assert.ok(Array.isArray(source.lessons) && source.lessons.length > 0, `${file} has no lessons`);

  const lessonIds = new Set();
  for (const lesson of source.lessons) {
    assert.ok(typeof lesson.id === "string" && lesson.id, `${file} has a lesson without an ID`);
    assert.ok(typeof lesson.title === "string" && lesson.title, `${file} has a lesson without a title`);
    assert.ok(!lessonIds.has(lesson.id), `${file} contains duplicate lesson ID ${lesson.id}`);
    assert.ok(Array.isArray(lesson.steps), `${file} lesson ${lesson.id} has no step list`);
    for (const field of ["skill", "concept", "summary", "whyUse", "code"]) {
      assert.ok(lesson[field] === undefined || typeof lesson[field] === "string",
        `${file} lesson ${lesson.id} has an invalid ${field}`);
    }
    lessonIds.add(lesson.id);
    for (const step of lesson.steps) {
      assert.ok(step && typeof step.id === "string" && step.id, `${file} lesson ${lesson.id} has a step without an ID`);
      for (const field of ["title", "objective", "instruction"]) {
        assert.ok(typeof step[field] === "string" && step[field], `${file} step ${step.id} has no ${field}`);
      }
      for (const field of ["task", "explanation"]) {
        assert.ok(step[field] === undefined || typeof step[field] === "string",
          `${file} step ${step.id} has an invalid ${field}`);
      }
    }
  }

  const titleEn = locale.strings[lessonLocaleKey(source.title)];
  const descriptionEn = locale.strings[lessonLocaleKey(source.description)];
  assert.ok(typeof titleEn === "string" && titleEn.trim(), `${file} is missing the English course title`);
  assert.ok(typeof descriptionEn === "string" && descriptionEn.trim(), `${file} is missing the English course description`);
  completionTracks.push({track,totalLessons:source.lessons.length,lessons:source.lessons.map(lesson=>({id:lesson.id,...(typeof lesson.legacyId==='string'?{legacyId:lesson.legacyId}:{}),...(track==='csharp'?{revision:lesson.revision,steps:lesson.steps.map(step=>({id:step.id,...(typeof step.stdin==='string'?{stdin:step.stdin}:{})}))}:{steps:[]})}))});
  entries.push({
    track,
    title: source.title,
    description: source.description,
    titleEn,
    descriptionEn,
    totalLessons: source.lessons.length
  });
}

const outputDirectory = "build/angular-assets";
await mkdir(outputDirectory, { recursive: true });
await writeFile(`${outputDirectory}/course-catalog.json`, JSON.stringify({ version: 1, tracks: entries }));
await writeFile(`${outputDirectory}/completion-index.json`,JSON.stringify({version:1,tracks:completionTracks}));
console.log(`Generated Angular catalog metadata for ${entries.length} tracks.`);
