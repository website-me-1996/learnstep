/**
 * compile-database-curriculum.cjs
 *
 * Builds the connected Database/Product curriculum from the authored blueprint.
 * The generated JSON remains the runtime artifact consumed by app.js.
 */

const fs = require("node:fs");
const path = require("node:path");
const { validateCurriculumFile } = require("./validate-curriculum-json.cjs");
const { buildCurriculum, modules } = require("./curriculum/database/blueprint.cjs");

function compile() {
  console.log("================================================================================");
  console.log("       Compiling Database/Product Curriculum from the authored blueprint        ");
  console.log("================================================================================");

  const rootData = buildCurriculum();
  const allLessons = rootData.lessons;
  console.log(`\nTotal lessons generated: ${allLessons.length} across ${modules.length} stages`);
  const seenIds = new Set();
  const seenLegacyIds = new Set();
  allLessons.forEach((lesson, index) => {
    if (lesson.order !== index) {
      throw new Error(`Lesson order mismatch at index ${index}: got ${lesson.order}`);
    }
    if (!lesson.id || seenIds.has(lesson.id)) {
      throw new Error(`Duplicate or missing lesson id at index ${index}: ${lesson.id}`);
    }
    seenIds.add(lesson.id);
    if (!/^database:\d{1,3}$/.test(lesson.legacyId || "") || seenLegacyIds.has(lesson.legacyId)) {
      throw new Error(`Invalid or duplicate legacyId at index ${index}: ${lesson.legacyId}`);
    }
    seenLegacyIds.add(lesson.legacyId);
  });
  console.log(`✔ order 0..${allLessons.length - 1}, unique ids (${seenIds.size}), and unique legacyIds (${seenLegacyIds.size}) verified.`);

  const jsonString = JSON.stringify(rootData, null, 2);
  const outPath = path.resolve(__dirname, "database-lessons.json");

  // Write file explicitly as UTF-8 without BOM
  const buffer = Buffer.from(jsonString, "utf8");
  fs.writeFileSync(outPath, buffer);
  console.log(`✔ Serialized ${buffer.length} bytes to ${outPath} (UTF-8 without BOM)`);

  const publicDir = path.resolve(__dirname, "public");
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }
  const publicPath = path.resolve(publicDir, "database-lessons.json");
  fs.writeFileSync(publicPath, buffer);
  console.log(`✔ Synchronized to public directory: ${publicPath}`);

  // Validate using canonical validator
  console.log("\nRunning strict canonical validator on generated file...");
  const validation = validateCurriculumFile(outPath, { strictQuality: true });
  if (!validation.valid) {
    console.error("✖ Validation failed with errors:");
    validation.errors.forEach((err) => console.error("  - " + err));
    process.exit(1);
  }

  console.log(`✔ SUCCESS: ${outPath} passed canonical validation! ${validation.lessonCount} lessons verified.`);
  console.log("================================================================================");
  return { outPath, count: allLessons.length };
}

if (require.main === module) {
  compile();
}

module.exports = { compile, modules };
