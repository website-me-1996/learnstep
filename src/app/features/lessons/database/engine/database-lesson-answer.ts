// @ts-nocheck — Phase 2 engine migration; strict internal typing scheduled with Phase 3 practice migration.
import { practiceInputLimit } from "../../../practice/practice-check.ts";

export function normalizeDatabaseAnswer(value) {
  return String(value === null ? "NULL" : value).normalize("NFKC").toLowerCase()
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, digit => String(digit.charCodeAt(0) & 15))
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[إأآ]/g, "ا").replace(/ى/g, "ي")
    .trim().replace(/^[\s"'`]+|[\s"'`.؟?!]+$/g, "").replace(/\s+/g, " ");
}

const unknown = /^(?:لا اعرف|مش عارف(?:ه)?|مش فاهم(?:ه)?|معرفش|ما اعرفش|مش واضح|ايه المطلوب|i don.t know|not sure|help|\?|\u061f)$/i;
const formatSpeech = /(?:اسم|منتج|طالب|name|product|student).{0,40}(?:مع|جنب|بجانب|with|next to).{0,40}(?:فئ|قسم|category|department)/i;
const shapeHeader = /^(?:[a-z_][a-z0-9_]*(?:\s*[,|→،]\s*|\s+)){1,}[a-z_][a-z0-9_]*$/i;
const allCandidates = /^(?:(?:كل|جميع) (?:صفوف )?(?:الفئات|الاقسام|الصفوف)(?: مع \p{L}+)?|all (?:category|department) rows(?: with \p{L}+)?)$/u;

function closeSpelling(left, right) {
  if (left.length < 4 || right.length < 4 || !/^[\p{L} ]+$/u.test(left + right)) return false;
  if (left.length === right.length) {
    let mismatches = 0;
    for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) mismatches++;
    return mismatches === 1;
  }
  const [short, long] = left.length < right.length ? [left, right] : [right, left];
  if (long.length !== short.length + 1) return false;
  let index = 0;
  while (index < short.length && long[index] === short[index]) index++;
  return long.slice(index + 1) === short.slice(index);
}

function distinctValues(rows, column) {
  return [...new Set(rows.map(row => normalizeDatabaseAnswer(row[column])))];
}

function cellMatches(input, expected, values = []) {
  const answer = normalizeDatabaseAnswer(input);
  const target = normalizeDatabaseAnswer(expected);
  if (answer === target) return true;
  if (values.includes(answer)) return false;
  const nearby = values.filter(value => closeSpelling(answer, value));
  return nearby.length === 1 && nearby[0] === target;
}

export function predictionCell(scene, progress) {
  if (!progress.shaped && !progress.cells.length) return null;
  const namesKnown = progress.shaped && scene.expected.columns.length > 1;
  for (const [rowIndex, row] of scene.expected.rows.entries()) {
    for (const [columnIndex, value] of row.entries()) {
      if (namesKnown && columnIndex === 0) continue;
      if (!progress.cells.includes(rowIndex + ":" + columnIndex)) return { rowIndex, columnIndex, value };
    }
  }
  return null;
}

function linesOfRows(text) {
  return text.trim().split(/[\r\n;]+|\s*\/\s*(?=[\p{L}])/u)
    .map(line => line.trim().replace(/^\|+|\|+$/g, ""))
    .filter(Boolean)
    .map(line => line.split(/\s*(?:\||→|=>|,|،)\s*|(?<=\p{L})\s*[-–]\s*(?=\p{L})/u).map(cell => cell.trim()));
}

function rowsAreAligned(actual, expected, values) {
  return actual.length === expected.length && actual.every((value, i) => cellMatches(value, expected[i], values[i]));
}

function validatePrediction(scene, attempt, progress) {
  const { rows, columns } = scene.expected;
  const values = columns.map((_, column) => distinctValues(rows, column));
  const cells = new Set(progress.cells);
  const current = predictionCell(scene, progress);
  if (current && !/[\n|,،;→]/.test(attempt)) {
    if (!cellMatches(attempt, current.value, values[current.columnIndex])) return { status: "retry", errorType: "output" };
    cells.add(current.rowIndex + ":" + current.columnIndex);
    return nextPrediction(scene, progress.shaped, cells);
  }
  if (!rows.length && /^(?:0|لا يوجد|فاضي|فارغ|صفر صفوف?|لا توجد صفوف|no rows|empty)$/i.test(normalizeDatabaseAnswer(attempt))) return { status: "correct" };
  let written = linesOfRows(attempt);
  const firstRow = written[0] || [];
  const isHeader = rowsAreAligned(firstRow, columns, columns.map(() => []));
  if (isHeader) written = written.slice(1);
  if (written.length > rows.length && rows.length) return { status: "extra", errorType: "output" };
  if (written.length === rows.length && scene.ordered && written.every((row, index) => rowsAreAligned(row, rows[index], values))) return { status: "correct" };
  const assigned = new Set();
  for (const row of written) {
    const matched = rows.findIndex((expected, index) => !assigned.has(index) && rowsAreAligned(row, expected, values));
    if (matched >= 0) assigned.add(matched);
  }
  if (written.length === rows.length && assigned.size === rows.length && !scene.ordered) return { status: "correct" };
  if (scene.ordered && assigned.size === rows.length && written.length === rows.length) return { status: "order", errorType: "concept" };

  const shape = columns.length > 1 && (
    isHeader || (columns.some(column => /name/i.test(column)) && formatSpeech.test(normalizeDatabaseAnswer(attempt))) ||
    (shapeHeader.test(attempt.trim()) && columns.every(column => normalizeDatabaseAnswer(attempt).includes(normalizeDatabaseAnswer(column))))
  );
  // Only lock cells that can be attributed unambiguously to the requested row.
  for (const [index, row] of written.entries()) {
    const matches = rows.flatMap((expected, rowIndex) =>
      cellMatches(row[0], expected[0], values[0]) && (!scene.ordered || index === rowIndex) ? [rowIndex] : []);
    const rowIndex = matches.length === 1 ? matches[0] : assigned.has(index) && rowsAreAligned(row, rows[index], values) ? index : -1;
    if (rowIndex < 0 || row.length > columns.length) continue;
    row.forEach((value, column) => {
      if (cellMatches(value, rows[rowIndex][column], values[column])) cells.add(rowIndex + ":" + column);
    });
  }
  if (cells.size > progress.cells.length || shape) return nextPrediction(scene, !!(shape || progress.shaped), cells);
  return { status: "retry", errorType: "output" };
}

function nextPrediction(scene, shaped, cells) {
  const found = [...cells];
  return { status: predictionCell(scene, { shaped, cells: found }) ? "partial" : "correct", shaped, cells: found, errorType: "incomplete" };
}

export function evaluateDatabaseAnswer(scene, attempt, progress = { cells: [], shaped: false }) {
  if (typeof attempt === "string" && unknown.test(normalizeDatabaseAnswer(attempt))) return { status: "clarify", errorType: "concept" };
  if (scene.kind === "predict") return validatePrediction(scene, String(attempt), progress);
  if (scene.kind === "choice") {
    const answer = normalizeDatabaseAnswer(attempt);
    const index = typeof attempt === "number" ? attempt : scene.options.findIndex((option, index) =>
      [...option, ...(scene.aliases?.[index] || [])].some(label => normalizeDatabaseAnswer(label) === answer)
        || (scene.id === "read-join" && index === 0 && allCandidates.test(answer)));
    return index === scene.correct ? { status: "correct" } : { status: "retry", errorType: "concept" };
  }
  if (scene.kind === "cell") {
    const accepted = [scene.expected, ...(scene.alternatives || [])];
    return { status: accepted.some(value => cellMatches(attempt, value, accepted.map(normalizeDatabaseAnswer))) ? "correct" : "retry", errorType: "output" };
  }
  return { status: "retry", errorType: "output" };
}

export function databaseVisualRecord(plan, saved) {
  const prior = saved?.revision === plan.revision ? saved : {};
  const answers = {};
  for (const scene of plan.scenes) {
    const item = prior.answers?.[scene.id] || {};
    const cells = scene.kind === "predict" && Array.isArray(item.cells) ? [...new Set(item.cells)].filter(key => {
      if (typeof key !== "string" || !/^\d+:\d+$/.test(key)) return false;
      const [row, column] = key.split(":").map(Number);
      return row < scene.expected.rows.length && column < scene.expected.columns.length;
    }) : [];
    answers[scene.id] = {
      state: ["correct", "solution"].includes(item.state) ? item.state : "",
      draft: typeof item.draft === "string" ? item.draft.slice(0, practiceInputLimit) : "",
      ...(item.scaffold === true ? { scaffold: true } : {}),
      shaped: scene.kind === "predict" && item.shaped === true,
      cells
    };
  }
  const openAt = plan.scenes.findIndex(scene => !answers[scene.id].state);
  const max = openAt < 0 ? plan.scenes.length - 1 : openAt;
  const cursor = Number.isInteger(prior.cursor) ? Math.max(0, Math.min(prior.cursor, max)) : max;
  return { revision: plan.revision, cursor, answers };
}

export function databaseResultDraft(scene, progress) {
  const expected = scene.expected;
  if (!expected) return null;
  const revealLabels = scene.kind === "predict" && progress.shaped && expected.columns.length > 1;
  const hasProgress = scene.kind === "predict" && (progress.shaped || progress.cells.length);
  const rows = !hasProgress ? [] : expected.rows.map((row, rowIndex) => row.map((value, column) =>
    (revealLabels && column === 0) || progress.cells.includes(rowIndex + ":" + column) ? value : null));
  const empty = rows.flatMap((row, rowIndex) => row.flatMap((_, column) =>
    (revealLabels && column === 0) || progress.cells.includes(rowIndex + ":" + column) ? [] : [[rowIndex, column]]));
  const current = scene.kind === "predict" ? predictionCell(scene, progress) : null;
  return { ...expected, rows, empty, marks: current ? [[current.rowIndex, expected.columns[current.columnIndex]]] : [] };
}

export function isDatabaseSceneVerified(answer) {
  return answer?.state === "correct";
}

export function databaseLessonVerification(plan, record) {
  const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];
  const answers = record?.answers || {};
  const unverifiedIndices = [];
  for (const [index, scene] of scenes.entries()) {
    if (!isDatabaseSceneVerified(answers[scene.id])) unverifiedIndices.push(index);
  }
  return {
    verified: scenes.length > 0 && unverifiedIndices.length === 0,
    unverifiedCount: unverifiedIndices.length,
    firstUnverifiedIndex: unverifiedIndices.length ? unverifiedIndices[0] : -1
  };
}
