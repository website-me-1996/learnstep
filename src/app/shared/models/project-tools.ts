import { LearnerProjectPhoto, parseLearnerGrowth } from "./learner-growth";

// Stable legacy IDs for the prerequisites in app.js abilityCatalog and lessons-data.js.
export const requirements = {
  pageSection: ["html:2", "html:3"],
  gallery: ["html:16", "css:35"],
  todos: ["js:60", "js:62", "js:99", "js:100"],
  note: ["js:44", "js:104", "js:105", "js:99"],
  message: ["js:2", "js:3"],
  signup: ["html:41", "html:44", "html:45"],
  calculator: ["js:11", "js:99", "js:100"],
  style: ["css:6", "css:12"]
};
export type Tool = keyof typeof requirements;
export type ProjectEdit =
  | { key: "pageSection"; title: string; description: string }
  | { key: "note"; text: string }
  | { key: "todos"; text: string }
  | { key: "gallery"; photo: LearnerProjectPhoto }
  | { key: "gallery" | "todos"; remove: number };

export function missing(raw: Readonly<Record<string, unknown>>, tool: Tool) {
  const completed = raw["completed"];
  return requirements[tool].filter(id => !Array.isArray(completed) || !completed.includes(id));
}

function text(value: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error("Invalid field");
  return value.trim();
}

type Json = Record<string, unknown>;
function record(value: unknown): Json {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid object");
  return value as Json;
}

// JSON property order is immaterial, but list order determines removal indices.
export function sameProjectValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, i) => sameProjectValue(item, b[i]));
  }
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key =>
    Object.hasOwn(b, key) && sameProjectValue((a as Json)[key], (b as Json)[key]));
}

export function applyProjectEdit(raw: Json, expected: unknown, edit: ProjectEdit) {
  if (missing(raw, edit.key).length) throw new Error("Locked tool");
  const data = record(raw["projectData"]);
  const old = data[edit.key];
  if (!sameProjectValue(old, expected)) throw new Error("Changed project field");
  const parsed = parseLearnerGrowth(raw);
  if (!parsed.ok) throw new Error("Invalid growth");
  const view = parsed.value.projectData;
  if (edit.key === "pageSection") {
    const page = record(old);
    for (const key of ["title", "description"] as const) {
      if (page[key] !== undefined && page[key] !== view.pageSection[key]) throw new Error("Invalid page");
    }
    data[edit.key] = { ...page, title: text(edit.title, 60), description: text(edit.description, 240) };
  } else if (edit.key === "note") {
    if ((old !== undefined && old !== view.note) || typeof edit.text !== "string" || edit.text.length > 500) {
      throw new Error("Invalid note");
    }
    data["note"] = edit.text;
  } else {
    const items = old === undefined ? [] : old;
    if (!Array.isArray(items) || items.length !== view[edit.key].length) throw new Error("Invalid list");
    if ("remove" in edit) {
      if (!Number.isInteger(edit.remove) || edit.remove < 0 || edit.remove >= items.length) throw new Error("Invalid index");
      items.splice(edit.remove, 1);
    } else if (edit.key === "todos") {
      if (items.length >= 60) throw new Error("Task limit");
      items.push(text(edit.text, 80));
    } else {
      const { src, id, caption, alt } = edit.photo;
      if (items.length >= 4 || src.length > 80000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src)
        || !/^gallery-[a-z0-9-]{1,90}$/.test(id) || items.some(item => item.id === id)) throw new Error("Invalid photo");
      const parts = raw["projectParts"] === undefined ? [] : raw["projectParts"];
      if (!Array.isArray(parts)) throw new Error("Invalid parts");
      items.push({ id, src, caption: text(caption, 60), alt: text(alt, 100) });
      parts.push({ id: "project-" + id, label: "صورة في معرضي: " + caption, course: "",
        objective: "أضفت صورة إلى معرض بطاقتي الشخصية.", code: "", note: alt });
      raw["projectParts"] = parts;
    }
    data[edit.key] = items;
  }
  raw["projectData"] = data;
}

export function editableLesson(id: string) {
  return /^lesson-(html|css|js|database):\d{1,3}$/.test(id);
}

export interface SnippetChange {
  id: string;
  original: string;
  previous: string | null;
  next: string | null;
}

// Keep the lesson artifact intact. The legacy reader preserves standard project parts.
export function reviseSnippet(raw: Json, change: SnippetChange) {
  const parts = raw["projectParts"];
  if (!Array.isArray(parts) || !editableLesson(change.id)) throw new Error("Invalid lesson");
  const copyId = "revision-" + change.id;
  const sources = parts.filter(item => item?.id === change.id);
  const copies = parts.filter(item => item?.id === copyId);
  const source = sources[0];
  if (sources.length !== 1 || typeof source.label !== "string" || typeof source.code !== "string" ||
      !source.code.trim() || source.code.length > 1200 || source.code !== change.original ||
      copies.length > 1 || (copies.length ? copies[0].code !== change.previous || typeof copies[0].code !== "string" : change.previous !== null)) {
    throw new Error("Changed snippet");
  }
  if (change.next === null) {
    if (!copies.length) throw new Error("No revision");
    parts.splice(parts.indexOf(copies[0]), 1);
  } else {
    if (!change.next.trim() || change.next.length > 1200) throw new Error("Invalid code");
    if (copies.length) copies[0].code = change.next;
    else {
      if (parts.length >= 600) throw new Error("Project part limit");
      parts.push({id: copyId, label: ("✎ " + source.label).slice(0, 100), code: change.next,
        course: source.course, objective: source.objective, note: ""});
    }
  }
}
