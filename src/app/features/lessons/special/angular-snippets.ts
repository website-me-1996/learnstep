// Keep snippet normalization aligned with the legacy Angular editor.
const BLOCKED_PATH_SEGMENTS = new Set([
  ".", "..", "__proto__", "constructor", "prototype",
  "node_modules", ".angular", ".git", "dist", "coverage"
]);

export function isAllowedProjectPath(path:string) {
  if (typeof path !== "string" || !path || path.length > 220 || path.startsWith("/") || path.includes("\\")) return false;
  const parts = path.split("/");
  if (parts.some((part) => !part || BLOCKED_PATH_SEGMENTS.has(part))) return false;
  return /\.(?:ts|html|css|scss|json|md|svg|txt)$/.test(path);
}
export function stripAngularComments(text:string) {
  if (typeof text !== "string") return "";
  let out = "";
  let i = 0;
  let quote = "";
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (quote) {
      out += ch;
      if (ch === "\\" && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) quote = "";
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (ch === "<" && text.slice(i, i + 4) === "<!--") {
      const end = text.indexOf("-->", i + 4);
      i = end < 0 ? text.length : end + 3;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

export function normalizeWhitespace(text:string) {
  if (typeof text !== "string") return "";
  return text
    .replace(/'([^'\r\n\\]*(?:\\.[^'\r\n\\]*)*)'/g, '"$1"')
    .replace(/;(?=\s*(?:[\r\n}]|$))/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([;:,{}()[\]=<>])\s*/g, "$1")
    .trim();
}

function normalizeTagAttributes(text:string) {
  return text.replace(/<([a-zA-Z][\w-]*)(\s+[^>]+?)(\/?)>/g, (full:string, tag:string, attrs:string, close:string) => {
    const parts = attrs.trim().match(/[^\s=<>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>]+))?/g);
    if (!parts || parts.length < 2) return full;
    const sorted = parts.map((p) => p.replace(/\s*=\s*/, "=").replace(/'/g, '"')).sort((a, b) => a.localeCompare(b));
    return "<" + tag + " " + sorted.join(" ") + close + ">";
  });
}

export function matchesExpectedSnippet(content:string, expected:string) {
  if (!expected.trim()) return false;
  // The final review explicitly asks for a congratulatory comment.
  if (expected.startsWith("//")) return content.split("\n").some(line=>line.trim()===expected.trim());
  const activeCode = stripAngularComments(content);
  if (activeCode.includes(expected)) return true;
  const normContent = normalizeWhitespace(activeCode);
  const normExpected = normalizeWhitespace(expected);
  if (!normExpected) return true;
  if (normContent.includes(normExpected)) return true;
  if (expected.includes("<")) {
    const tagContent = normalizeWhitespace(normalizeTagAttributes(activeCode));
    const tagExpected = normalizeWhitespace(normalizeTagAttributes(expected));
    if (tagExpected && tagContent.includes(tagExpected)) return true;
  }
  return false;
}
