import { parser } from "@lezer/html";

// The DOM parser silently repairs incomplete markup. Check the source first so
// learners get feedback about missing closing tags, even when the preview works.
export function htmlSyntaxError(source) {
  let error;
  parser.parse(source).iterate({
    enter(node) {
      if (error) return false;
      if (node.type.isError) {
        error = ["راجع صياغة وسوم HTML وعلامات التنصيص.", "Check the HTML tags and quotes."];
        return false;
      }
      if (node.name === "Element") {
        const open = node.node.getChild("OpenTag");
        const name = open?.getChild("TagName");
        if (name && !node.node.getChild("CloseTag")) {
          const tag = source.slice(name.from, name.to).toLowerCase();
          error = ["وسم الإغلاق </" + tag + "> ناقص.", "Missing closing tag </" + tag + ">."];
          return false;
        }
      }
      if (node.name === "OpenTag" || node.name === "SelfClosingTag") {
        const names = new Set();
        for (const attr of node.node.getChildren("Attribute")) {
          const name = attr.getChild("AttributeName");
          if (!name) continue;
          const key = source.slice(name.from, name.to).toLowerCase();
          if (names.has(key)) {
            error = ["الخاصية " + key + " مكتوبة مرتين في نفس الوسم.", "The attribute " + key + " is repeated in the same tag."];
            return false;
          }
          names.add(key);
        }
      }
    }
  });
  return error;
}

// Only these extra attributes are harmless in the provided exercise preview.
// Keep script handlers, inline styles, navigation and state-changing attributes
// subject to the exercise's explicit requirements.
export function isSafeExtraHtmlAttribute(name) {
  return name === "class" || name === "title" || /^data-[a-z0-9_-]+$/.test(name);
}

export function matchesHtmlAttribute(name, actual, expected) {
  if (name !== "class") return actual === expected;
  const tokens = new Set(String(actual).trim().split(/\s+/));
  return String(expected).trim().split(/\s+/).every(token => tokens.has(token));
}
