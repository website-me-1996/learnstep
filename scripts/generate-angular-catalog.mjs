import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const tracks = ["html", "css", "js", "database", "angular", "csharp"];
const entries = [];

for (const track of tracks) {
  const file = `${track}-lessons.json`;
  const source = JSON.parse(await readFile(file, "utf8"));
  const published = JSON.parse(await readFile(`public/${file}`, "utf8"));
  assert.deepEqual(published, source, `${file} has conflicting root and public copies`);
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

  entries.push({
    track,
    title: source.title,
    description: source.description,
    totalLessons: source.lessons.length
  });
}

const outputDirectory = "build/angular-assets";
await mkdir(outputDirectory, { recursive: true });
await writeFile(`${outputDirectory}/course-catalog.json`, JSON.stringify({ version: 1, tracks: entries }));
console.log(`Generated Angular catalog metadata for ${entries.length} tracks.`);
