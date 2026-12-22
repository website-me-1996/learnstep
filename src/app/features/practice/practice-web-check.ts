import { checkBuildAnswer } from "../lessons/web/engine/guided-web-engine.ts";
import { htmlSyntaxError, isSafeExtraHtmlAttribute, matchesHtmlAttribute } from "../lessons/web/html-answer-check.ts";

import {checkScript} from "./practice-script-check.ts";
import type {Step,Pair,Result} from "./lab-model";
type Attr=[string,string|boolean];
type Markup=["text",string]|[string,Attr[],Markup[]];
const words = (input:string) => input.replace(/\s+/g, " ").trim();
const htmlBoolean = new Set(["disabled", "required", "multiple", "checked", "selected", "hidden", "open", "readonly", "autofocus"]);
const htmlEnumAttrs = new Set(["type", "scope", "dir", "method", "autocomplete", "target", "rel", "loading", "decoding", "crossorigin"]);

const cssNamedColors:Record<string,number[]> = {
  black: [0, 0, 0], silver: [192, 192, 192], gray: [128, 128, 128], grey: [128, 128, 128],
  white: [255, 255, 255], maroon: [128, 0, 0], red: [255, 0, 0], purple: [128, 0, 128],
  fuchsia: [255, 0, 255], magenta: [255, 0, 255], green: [0, 128, 0], lime: [0, 255, 0],
  olive: [128, 128, 0], yellow: [255, 255, 0], navy: [0, 0, 128], blue: [0, 0, 255],
  teal: [0, 128, 128], aqua: [0, 255, 255], cyan: [0, 255, 255], orange: [255, 165, 0],
  rebeccapurple: [102, 51, 153], crimson: [220, 20, 60], coral: [255, 127, 80],
  gold: [255, 215, 0], indigo: [75, 0, 130], tomato: [255, 99, 71], slategray: [112, 128, 144],
  slategrey: [112, 128, 144], darkblue: [0, 0, 139], darkgreen: [0, 100, 0], darkred: [139, 0, 0],
  lightblue: [173, 216, 230], lightgreen: [144, 238, 144], lightgray: [211, 211, 211], lightgrey: [211, 211, 211],
  honeydew: [240, 255, 240], mintcream: [245, 255, 250], aliceblue: [240, 248, 255], ivory: [255, 255, 240]
};

const cssPropertyAliases:Record<string,string[]> = {
  "margin-block-end": ["margin-block-end", "margin-bottom"],
  "margin-bottom": ["margin-bottom", "margin-block-end"],
  "margin-block-start": ["margin-block-start", "margin-top"],
  "margin-top": ["margin-top", "margin-block-start"],
  "overflow-wrap": ["overflow-wrap", "word-wrap"],
  "word-wrap": ["word-wrap", "overflow-wrap"]
};

function htmlNodes(parent:ParentNode):Markup[] {
  return Array.from(parent.childNodes).flatMap((node):Markup[] => {
    if (node.nodeType === 3) {
      const normalizedText = words(node.textContent??"").replace(/\.$/, "").toLowerCase();
      return normalizedText ? [["text", normalizedText]] : [];
    }
    if (node.nodeType !== 1) return [];
    const element=node as Element;
    const attributes = Array.from(element.attributes, ({ name, value }):Attr => {
      const trimmed = value.trim();
      const val = htmlBoolean.has(name) ? true
        : name === "class" ? words(trimmed).split(" ").filter(Boolean).sort().join(" ")
        : htmlEnumAttrs.has(name) ? trimmed.toLowerCase()
        : value;
      return [name, val];
    }).sort(([a], [b]) => a.localeCompare(b));
    return [[element.localName, attributes, htmlNodes(element)]];
  });
}

function markupDifference(expected:Markup[], actual:Markup[], parent = "HTML"):Pair|null {
  if (expected.length !== actual.length) return [
    "راجع عدد العناصر أو النص داخل " + parent + ".",
    "Check the number of elements or text inside " + parent + "."
  ];
  for (let i = 0; i < expected.length; i++) {
    const [tag, attrs, children] = expected[i];
    const [actualTag, actualAttrs, actualChildren] = actual[i];
    if (tag !== actualTag) return ["المطلوب " + tag + " في هذا المكان. الموجود " + actualTag + ".", "Expected " + tag + " here, found " + actualTag + "."];
    if (tag === "text") {
      if (attrs !== actualAttrs) return ["راجع النص داخل " + parent + ".", "Check the text inside " + parent + "."];
      continue;
    }
    if(typeof attrs==="string"||typeof actualAttrs==="string"||!children||!actualChildren)return ["راجع بنية العنصر.","Check the element structure."];
    for (const [name, value] of attrs) {
      const found = actualAttrs.find(attr => attr[0] === name);
      if (!found || !(typeof found[1]==="boolean"||typeof value==="boolean"?found[1]===value:matchesHtmlAttribute(name,found[1],value))) return [
        "راجع الخاصية " + name + " في وسم " + tag + ".",
        "Check the " + name + " attribute on " + tag + "."
      ];
    }
    for (const [name] of actualAttrs) {
      if (!attrs.some(attr => attr[0] === name) && !isSafeExtraHtmlAttribute(name)) return [
        "الخاصية الإضافية " + name + " في وسم " + tag + " مش مناسبة للخطوة دي.",
        "The extra attribute " + name + " on " + tag + " is not allowed in this step."
      ];
    }
    const childError = markupDifference(children, actualChildren, tag);
    if (childError) return childError;
  }
  return null;
}

function markupCheck(step:Step, input:string):Result {
  const syntax = htmlSyntaxError(input);
  if (syntax) return { error: syntax };
  const parse = (source:string) => {
    const template = document.createElement("template");
    template.innerHTML = source;
    return template;
  };
  const expected = htmlNodes(parse(step.canonical!).content);
  const submitted = parse(input);
  const actual = htmlNodes(submitted.content);
  const error = markupDifference(expected, actual);
  return error ? { error } : { code: submitted.innerHTML };
}

function normalizeColorToken(token:string):string|null {
  const lower = token.trim().toLowerCase();
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/.exec(lower)?.[1];
  if (hex) {
    const ch = (hex.length === 3 ? [...hex].map(c => c + c) : hex.match(/../g)??[]).map(c => parseInt(c, 16));
    return "rgb(" + ch[0] + "," + ch[1] + "," + ch[2] + ")";
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*(?:1|100%))?\s*\)$/.exec(lower);
  if (rgb) return "rgb(" + Number(rgb[1]) + "," + Number(rgb[2]) + "," + Number(rgb[3]) + ")";
  const hsl = /^hsla?\(\s*(\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%\s*[,\s]\s*(\d+(?:\.\d+)?)%(?:\s*[,/]\s*(?:1|100%))?\s*\)$/.exec(lower);
  if (hsl) {
    const h = ((Number(hsl[1]) % 360) + 360) % 360;
    const s = Math.min(100, Math.max(0, Number(hsl[2]))) / 100;
    const l = Math.min(100, Math.max(0, Number(hsl[3]))) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
      : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return "rgb(" + Math.round((r1 + m) * 255) + "," + Math.round((g1 + m) * 255) + "," + Math.round((b1 + m) * 255) + ")";
  }
  if (Object.hasOwn(cssNamedColors, lower)) {
    const ch = cssNamedColors[lower];
    return "rgb(" + ch[0] + "," + ch[1] + "," + ch[2] + ")";
  }
  return null;
}

function normalizeCssNumberUnit(text:string):string {
  return text
    .replace(/\b(\d+(?:\.\d+)?)rem\b/gi, (_, num) => {
      const px = Math.round(Number(num) * 16 * 1000) / 1000;
      return px + "px";
    })
    .replace(/\b0(?:px|rem|em|%|ch)\b/gi, "0")
    .replace(/\b(\d+)\.0+(?=[a-z%]|\b)/gi, "$1")
    .replace(/\b(\d+\.\d*?[1-9])0+(?=[a-z%]|\b)/gi, "$1");
}

function splitCssTokens(value:string):string[] {
  const tokens:string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of value.trim()) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (current) { tokens.push(current); current = ""; }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

function canonicalCssValue(property:string, candidate:string, style:CSSStyleDeclaration|null):string {
  const stripped = candidate.replace(/\s*!important\s*$/i, "").trim();
  if (!stripped) return "";
  let base = stripped;
  if (style) {
    style.cssText = "";
    style.setProperty(property, stripped);
    const parsed = style.getPropertyValue(property);
    if (!parsed) return "";
    base = parsed;
  }
  let val = words(base).toLowerCase().replace(/\s*([,()])\s*/g, "$1").replace(/\s*\/\s*/g, " / ");
  val = normalizeCssNumberUnit(val);
  if (property === "font-weight") {
    if (val === "bold") return "700";
    if (val === "normal") return "400";
  }
  if (property === "overflow-wrap" || property === "word-wrap") {
    if (val === "break-word") return "anywhere";
  }
  if (property === "grid-template-columns" || property === "grid-template-rows") {
    val = val.replace(/repeat\(\s*(\d+)\s*,\s*([^)]+)\)/g, (full, count, track) => {
      const n = Number(count);
      if (!Number.isInteger(n) || n < 1 || n > 12) return full;
      return Array(n).fill(words(track)).join(" ");
    });
  }
  if (property === "grid-column") {
    if (val === "1 / span 2" || val === "span 2" || val === "1 / 3") return "1 / -1";
  }
  if (property === "border") {
    const tokens = splitCssTokens(val).map(tok => normalizeColorToken(tok) || normalizeCssNumberUnit(tok));
    return tokens.sort().join(" ");
  }
  const color = normalizeColorToken(val);
  if (color) return color;
  return val;
}

function cssCheck(step:Step, input:string):Result {
  const css = input.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  const block = /^([^{}]+)\{([^{}]*)\}$/.exec(css);
  if (block && words(block[1]) !== words(step.selector??"")) {
    return { error: ["السطر مطلوب داخل " + step.selector + ". راجع اسم المحدّد.", "Put the declaration in " + step.selector + ". Check the selector."] };
  }
  const source = (block ? block[2] : css).trim();
  if (!step.allowed||!step.property) return checkBuildAnswer(step, source, []);
  const declaration = /^([a-z-]+)\s*:\s*([^;{}]+?)\s*;?$/i.exec(source);
  const enteredProp = declaration?.[1].toLowerCase();
  const acceptedProps = cssPropertyAliases[step.property] || [step.property];
  if (!enteredProp || !acceptedProps.includes(enteredProp)) return checkBuildAnswer(step, source, []);
  const rawValue = declaration![2];
  const cleanValue = rawValue.replace(/\s*!important\s*$/i, "").trim();
  const style = typeof document === "undefined" ? null : document.createElement("div").style;
  const parsed = canonicalCssValue(enteredProp, rawValue, style);
  const allowedNormalized = step.allowed.map(candidate => canonicalCssValue(step.property!, candidate, style));
  let matched = Boolean(parsed) && allowedNormalized.includes(parsed);
  if (!matched && step.property === "line-height" && step.allowed.length > 1) {
    const nums = step.allowed.map(Number).filter(Number.isFinite);
    const actualNum = Number(parsed);
    if (nums.length === step.allowed.length && Number.isFinite(actualNum)) {
      matched = actualNum >= Math.min(...nums) && actualNum <= Math.max(...nums);
    }
  }
  if (matched) return { code: enteredProp + ": " + cleanValue + ";" };
  return { error: ["خاصية " + step.property + " موجودة. راجع قيمتها أو الوحدة حسب السؤال.", "You used " + step.property + ". Check its value and unit against the task."] };
}


// All four web snippet kinds now use TypeScript checks.
export function checkWebSnippet(step:Step,input:string):Result {
 if(step.kind==="html"&&step.canonical)return markupCheck(step,input);
 if(step.kind==="css")return cssCheck(step,input);
 if(step.kind==="js"||step.kind==="angular")return checkScript(step,input);
 return checkBuildAnswer(step,input,[]);
}
