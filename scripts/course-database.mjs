import assert from "node:assert/strict";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import initSqlJs from "sql.js";
import { lessonTracks } from "../curriculum-language.js";
import {syncPublicCurriculum} from "./sync-public-curriculum.mjs";
await syncPublicCurriculum();

const SQL = await initSqlJs();
const db = new SQL.Database();
const schema = `
CREATE TABLE IF NOT EXISTS course_tracks (
  track TEXT PRIMARY KEY, metadata TEXT NOT NULL, digest TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS course_lessons (
  track TEXT NOT NULL REFERENCES course_tracks(track),
  lesson_id TEXT NOT NULL, position INTEGER NOT NULL, payload TEXT NOT NULL,
  PRIMARY KEY(track, lesson_id), UNIQUE(track, position)
);`;
db.run("PRAGMA foreign_keys=ON");
db.run(schema);
db.run("BEGIN");
const sources = new Map();
let originalBytes = 0;
for (const track of lessonTracks) {
  const file = track + "-lessons.json";
  const raw = await readFile(file);
  originalBytes += raw.length;
  const source = JSON.parse(raw);
  assert.deepEqual(JSON.parse(await readFile("public/" + file)), source, file + " has conflicting copies");
  const { lessons, ...metadata } = source;
  assert.equal(metadata.track, track);
  assert.ok(lessons.length);
  sources.set(track, source);
  const digest = createHash("sha256").update(JSON.stringify(source)).digest("hex");
  db.run("INSERT INTO course_tracks VALUES (?,?,?)", [track, JSON.stringify(metadata), digest]);
  for (const [index, lesson] of lessons.entries()) {
    assert.ok(lesson.id && lesson.title, track + " missing lesson ID or title at " + index);
    db.run("INSERT INTO course_lessons VALUES (?,?,?,?)", [track, lesson.id, index, JSON.stringify(lesson)]);
  }
}
db.run("COMMIT");
const bytes = db.export();
db.close();

// Open the serialized database again and compare every field before publication.
const saved = new SQL.Database(bytes);
assert.equal(saved.exec("PRAGMA integrity_check")[0].values[0][0], "ok");
const output = new Map();
let count = 0;
let size = 0;
for (const [track, original] of sources) {
  const [[metadata]] = saved.exec("SELECT metadata FROM course_tracks WHERE track=?", [track])[0].values;
  const lessons = saved.exec("SELECT payload FROM course_lessons WHERE track=? ORDER BY position", [track])[0]
    .values.map(([payload]) => JSON.parse(payload));
  const restored = { ...JSON.parse(metadata), lessons };
  assert.deepEqual(restored, original);
  const json = JSON.stringify(restored);
  output.set(track, json);
  count += lessons.length;
  size += Buffer.byteLength(json);
}

await mkdir("build", { recursive: true });
await writeFile("build/courses.sqlite.tmp", bytes);
await rename("build/courses.sqlite.tmp", "build/courses.sqlite");
if (process.argv.includes("--publish")) {
  await mkdir("dist", { recursive: true });
  for (const [track, json] of output) {
    await writeFile("dist/" + track + "-lessons.json", json);
  }
}
if (process.argv.includes("--d1")) {
  // Import into a fresh D1 database. Existing content is never deleted.
  const statements = [schema];
  for (const table of ["course_tracks", "course_lessons"]) {
    const columns = saved.exec("PRAGMA table_info(" + table + ")")[0].values.map(row => "quote(" + row[1] + ")");
    for (const row of saved.exec("SELECT " + columns.join(",") + " FROM " + table)[0].values) {
      statements.push("INSERT INTO " + table + " VALUES (" + row.join(",") + ");");
    }
  }
  const script = statements.join("\n");
  const check = new SQL.Database();
  check.run(script);
  for (const table of ["course_tracks", "course_lessons"]) {
    const query = "SELECT * FROM " + table + " ORDER BY 1,2";
    assert.deepEqual(check.exec(query), saved.exec(query));
  }
  check.close();
  await writeFile("build/courses.sql", script);
}
saved.close();
console.log("Verified", count, "lessons in", sources.size, "tracks.", originalBytes, "→", size, "bytes before compression.");
