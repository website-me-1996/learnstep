// Validate the actual release output, including assets outside the initial JS budget.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync, readdirSync} from "node:fs";
import {join, resolve} from "node:path";
import {gzipSync} from "node:zlib";

const root = resolve("build/angular-app/browser");
const read = path => readFileSync(join(root, path));
const json = path => JSON.parse(read(path));
const expected = {html:54, css:94, js:119, database:124, angular:106, csharp:117};
const {tracks} = json("assets/course-catalog.json");
const index=json("assets/completion-index.json");
assert.equal(index.version,1);
assert.deepEqual(index.tracks.map(t=>t.track),Object.keys(expected));
let fullCurriculumBytes=0;
assert.deepEqual(tracks.map(c => c.track), Object.keys(expected));
for (const {track, totalLessons} of tracks) {
  assert.equal(totalLessons, expected[track], track);
  const course = track + "-lessons.json";
  const built = read("curriculum/" + course);
  fullCurriculumBytes+=built.length;
  const original=JSON.parse(built);
  assert.deepEqual(index.tracks.find(t=>t.track===track),{track,totalLessons,lessons:original.lessons.map(l=>({id:l.id,...(typeof l.legacyId==="string"?{legacyId:l.legacyId}:{}),...(track==="csharp"?{revision:l.revision,steps:l.steps.map(s=>({id:s.id,...(typeof s.stdin==="string"?{stdin:s.stdin}:{})}))}:{steps:[]})}))});
  assert.ok(built.equals(readFileSync(course)), course + " differs from source");
  assert.ok(built.equals(readFileSync("public/" + course)), course + " differs from public");
  const pack = "i18n/en/" + track + ".json";
  assert.ok(read(pack).equals(readFileSync("public/" + pack)), pack);
}
const indexBytes=read("assets/completion-index.json").length;
assert.ok(indexBytes<fullCurriculumBytes/5,"Completion metadata must remain substantially smaller");
console.log("COMPLETION_PAYLOAD",JSON.stringify({previousFullCurriculumBytes:fullCurriculumBytes,completionIndexBytes:indexBytes,reductionPercent:100*(1-indexBytes/fullCurriculumBytes)}));
const runtime = json("csharp-dotnet/manifest.json");
assert.ok(runtime.files.length && runtime.references.length);
for (const item of runtime.files) {
  const file = read("csharp-dotnet/" + item.file);
  assert.equal(file.length, item.bytes, item.file);
  assert.equal(createHash("sha256").update(file).digest("hex"), item.sha256, item.file);
}
const files = readdirSync(root, {recursive:true, withFileTypes:true}).filter(f => f.isFile());
const entryFiles = new Set(Array.from(read("index.html").toString().matchAll(
  /(?:src|href)="([^"/]+\.(?:js|css))"/g), match => match[1]));
assert.ok(entryFiles.size >= 2);
for (const name of entryFiles) assert.ok(read(name).length, name);
const metrics = {};
function measure(group, bytes) {
  const stats = metrics[group] ??= {files:0, bytes:0, gzipBytes:0};
  stats.files++;
  stats.bytes += bytes.length;
  stats.gzipBytes += gzipSync(bytes).length;
}
for (const file of files) {
  const bytes = readFileSync(join(file.parentPath,file.name));
  const name = file.name;
  if (name.endsWith(".wasm")) assert.equal(bytes.readUInt32BE(0), 0x0061736d, name);
  const group = file.parentPath === root && entryFiles.has(name) ? "entry"
    : name === "local-tutor-worker.js" || name.startsWith("ort-wasm-") ? "localTutor"
    : name === "sql-wasm-browser.wasm" ? "sqlite"
    : file.parentPath.includes("csharp-dotnet") ? "dotnet" : "other";
  measure(group, bytes);
  metrics.all ??= {files:0, bytes:0, gzipBytes:0};
  metrics.all.files++;
  metrics.all.bytes += bytes.length;
}
metrics.all.gzipBytes = Object.entries(metrics).reduce((sum,[key,stat]) => key === "all" ? sum : sum + stat.gzipBytes, 0);
assert.ok(metrics.entry.bytes < 1_000_000);
assert.equal(metrics.localTutor?.files ?? 0, 0, "Legacy ONNX/WASM local tutor assets must not be shipped in Angular output");
assert.equal(metrics.sqlite.files, 1);
assert.ok(read("assets/sql-wasm-browser.wasm").equals(readFileSync("node_modules/sql.js/dist/sql-wasm-browser.wasm")));
console.log("Verified 614 mirrored lessons, six English packs, zero ONNX/WASM bloat, and",runtime.files.length,".NET file hashes.");
console.table(metrics);

const discoveryFiles=["agent-manifest.json","learnstep.network.json","links.json","oaw-runtime.js","oaw-protocol.js","ai-catalog.json",".well-known/ai-catalog.json","robots.txt"];
for(const name of discoveryFiles)assert.ok(read(name).equals(readFileSync("public/"+name)),name+" differs from public source");
const discovery=json("agent-manifest.json");
const entry=discovery.networks.find(network=>network.name==="learnstep");
assert.ok(entry);
assert.equal(entry.front_man,"next_step");
assert.equal(entry.hocon,"./learnstep.network.json");
assert.equal(discovery.deployment.runtime,"./oaw-runtime.js");
const network=json("learnstep.network.json");
assert.equal(network.metadata.front_man,entry.front_man);
assert.deepEqual(network.tools.map(tool=>tool.name).sort(),["evaluation","exercise","next_step","placement"]);
assert.ok(read("oaw-runtime.js").toString().includes('"./oaw-protocol.js"'));
console.log("Public agent discovery, four roles and original runtime preserved in Angular output.");
