import { buildSteps, type BuildPair, type BuildStep } from "./guided-web-steps.ts";
import { htmlSyntaxError, isSafeExtraHtmlAttribute, matchesHtmlAttribute } from "./html-answer-check.ts";

export const maxInputLength = 600;
const punctuation: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

export interface BuildCheckResult {
  code?: string;
  error?: BuildPair;
}

export interface BuildFiles {
  html: string;
  css: string;
  js: string;
}

export interface BuildPageOptions {
  lang: string;
  title: string;
  previewScript?: string;
  previewStyles?: string;
  previewSetup?: string;
}

export interface BuildCheckStep {
  id: string;
  kind: string;
  tag?: string;
  attribute?: [string, string];
  text?: "empty" | "required" | string;
  property?: string;
  unit?: string;
  range?: [number, number] | readonly number[];
  allowed?: readonly string[];
}

function checkHtml(step: BuildCheckStep, source: string): BuildCheckResult {
  const tag = step.tag ?? "";
  const invalid: BuildCheckResult = {
    error: [
      `اكتب عنصر ${tag} واحد بوسم فتح ووسم قفل.`,
      `Write one ${tag} element with an opening and closing tag.`
    ]
  };
  const cleaned = source.replace(/<!--[\s\S]*?-->/g, "").trim();
  const tagPattern = new RegExp(`^<${tag}\\b[\\s\\S]*</${tag}\\s*>$`, "i");
  if (!tagPattern.test(cleaned)) return invalid;
  const syntax = htmlSyntaxError(cleaned);
  if (syntax) return { error: syntax };
  const template = document.createElement("template");
  template.innerHTML = cleaned;
  const element = template.content.firstElementChild;
  if (
    element?.localName !== tag ||
    Array.from(template.content.childNodes).some(
      node => node !== element && (node.nodeType !== 3 || (node.textContent ?? "").trim())
    ) ||
    Array.from(element.childNodes).some(node => node.nodeType !== 3)
  ) {
    return invalid;
  }

  const [name, value] = step.attribute ?? [];
  if (name && value !== undefined && !matchesHtmlAttribute(name, element.getAttribute(name) || "", value)) {
    return {
      error: [
        `اكتب ${name}="${value}" في وسم الفتح.`,
        `Put ${name}="${value}" in the opening tag.`
      ]
    };
  }
  const extra = Array.from(element.attributes).find(
    attr =>
      attr.name !== name &&
      !isSafeExtraHtmlAttribute(attr.name) &&
      !(tag === "button" && attr.name === "type" && attr.value.trim().toLowerCase() === "button")
  );
  if (extra) {
    return {
      error: [
        `راجع الخاصية الإضافية ${extra.name}؛ مش مناسبة للخطوة دي.`,
        `Check the extra attribute ${extra.name}; it is not allowed in this step.`
      ]
    };
  }
  const content = (element.textContent ?? "").trim();
  if (step.text === "required" && !content) {
    return { error: ["اكتب النص اللي هيظهر بين الوسمين.", "Write the visible text between the tags."] };
  }
  if (step.text === "empty" && content) {
    return { error: ["سيب المساحة بين الوسمين فاضية دلوقتي.", "Leave the space between the tags empty for now."] };
  }
  // Re-serialize only validated attributes and literal text, escaping both.
  const safeText = content.replace(/[&<>]/g, char => punctuation[char] ?? char);
  const escapeAttribute = (attrValue: string): string =>
    attrValue.replace(/[&<>"]/g, char => punctuation[char] || "&quot;");
  const attrs = Array.from(element.attributes).filter(attr => attr.name !== "type" || tag !== "button");
  const attribute = attrs.map(attr => ` ${attr.name}="${escapeAttribute(attr.value)}"`).join("");
  const type = tag === "button" ? ' type="button"' : "";
  return { code: `<${tag}${attribute}${type}>${safeText}</${tag}>` };
}

const namedColorRgb: Readonly<Record<string, readonly [number, number, number]>> = {
  white: [255, 255, 255], ivory: [255, 255, 240], snow: [255, 250, 250], ghostwhite: [248, 248, 255],
  whitesmoke: [245, 245, 245], seashell: [255, 245, 238], beige: [245, 245, 220], oldlace: [253, 245, 230],
  floralwhite: [255, 250, 240], honeydew: [240, 255, 240], mintcream: [245, 255, 250], azure: [240, 255, 255],
  aliceblue: [240, 248, 255], lavender: [230, 230, 250], lavenderblush: [255, 240, 245], mistyrose: [255, 228, 225],
  linen: [250, 240, 230], antiquewhite: [250, 235, 215], cornsilk: [255, 248, 220], lightyellow: [255, 255, 224],
  lemonchiffon: [255, 250, 205], papayawhip: [255, 239, 213], blanchedalmond: [255, 235, 205], bisque: [255, 228, 196],
  lightcyan: [224, 255, 255], palegreen: [152, 251, 152], lightgreen: [144, 238, 144], lightblue: [173, 216, 230],
  powderblue: [176, 224, 230], paleturquoise: [175, 238, 238], lightgray: [211, 211, 211], lightgrey: [211, 211, 211],
  gainsboro: [220, 220, 220], silver: [192, 192, 192], wheat: [245, 222, 179], khaki: [240, 230, 140],
  pink: [255, 192, 203], lightpink: [255, 182, 193], peachpuff: [255, 218, 185], moccasin: [255, 228, 181],
  black: [0, 0, 0], navy: [0, 0, 128], darkblue: [0, 0, 139], darkgreen: [0, 100, 0], maroon: [128, 0, 0],
  purple: [128, 0, 128], teal: [0, 128, 128], red: [255, 0, 0], blue: [0, 0, 255], green: [0, 128, 0],
  gray: [128, 128, 128], grey: [128, 128, 128], yellow: [255, 255, 0], cyan: [0, 255, 255], orange: [255, 165, 0]
};

function parseCssColorChannels(value: string): readonly [number, number, number] | null {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value)?.[1];
  if (hex) {
    const parts = hex.length === 3 ? [...hex].map(char => char + char) : hex.match(/../g);
    if (parts && parts.length === 3) {
      return [parseInt(parts[0], 16), parseInt(parts[1], 16), parseInt(parts[2], 16)];
    }
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*(?:1|0?\.\d+|100%))?\s*\)$/i.exec(value);
  if (rgb) {
    const ch: [number, number, number] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    if (ch.every(n => n >= 0 && n <= 255)) return ch;
  }
  const hsl = /^hsla?\(\s*(\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%\s*[,\s]\s*(\d+(?:\.\d+)?)%(?:\s*[,/]\s*(?:1|0?\.\d+|100%))?\s*\)$/i.exec(value);
  if (hsl) {
    const h = ((Number(hsl[1]) % 360) + 360) % 360;
    const s = Math.min(100, Math.max(0, Number(hsl[2]))) / 100;
    const l = Math.min(100, Math.max(0, Number(hsl[3]))) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r1, g1, b1] =
      h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
      h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
  }
  if (Object.hasOwn(namedColorRgb, value)) return namedColorRgb[value];
  return null;
}

function checkCss(step: BuildCheckStep, source: string, answers: readonly unknown[]): BuildCheckResult {
  const property = step.property ?? "";
  const match = /^([a-z-]+)\s*:\s*([^;{}]+?)\s*;?$/i.exec(source);
  if (match?.[1].toLowerCase() !== property) {
    return {
      error: [
        `اكتب ${property} وحط نقطتين قبل القيمة في نفس السطر.`,
        `Write one declaration for ${property} with a colon before the value.`
      ]
    };
  }
  const value = match[2].replace(/\s*!important\s*$/i, "").trim().toLowerCase().replace(/\s+/g, " ");
  if (step.allowed && !step.allowed.includes(value)) {
    return { error: [`جرّب القيمة ${step.allowed[0]}.`, `Try the value ${step.allowed[0]}.`] };
  }
  if (step.unit) {
    const numericValue = /^(\d+(?:\.\d+)?)(%|px|rem)$/.exec(value);
    const matchesUnit =
      numericValue && (numericValue[2] === step.unit || (step.unit === "px" && numericValue[2] === "rem"));
    if (!matchesUnit) {
      return { error: [`اكتب رقم وبعده ${step.unit} مباشرة.`, `Put ${step.unit} directly after a number.`] };
    }
    const amount = numericValue[2] === "rem" ? Number(numericValue[1]) * 16 : Number(numericValue[1]);
    if (step.range && (amount < step.range[0] || amount > step.range[1])) {
      const range = step.range.map(limit => limit + step.unit!).join(" – ");
      return { error: [`جرّب قيمة في النطاق ${range}.`, `Try a value in the range ${range}.`] };
    }
    if (step.id === "adjust") {
      const initial = answers[buildSteps.findIndex(item => item.id === "padding")];
      const priorText = typeof initial === "string" ? initial.split(":")[1] ?? "" : "";
      const prior = /^\s*(\d+(?:\.\d+)?)(px|rem)\s*;?\s*$/i.exec(priorText);
      const previous = prior ? Number(prior[1]) * (prior[2].toLowerCase() === "rem" ? 16 : 1) : NaN;
      if (amount < 8 || !(amount < previous)) {
        return {
          error: [
            `اختار قيمة أقل من ${previous}px وعلى الأقل 8px.`,
            `Choose a value below ${previous}px and at least 8px.`
          ]
        };
      }
    }
  }
  if (property === "background-color") {
    const channels = parseCssColorChannels(value);
    if (!channels) {
      return {
        error: [
          "اكتب لونًا صحيحًا مثل #eaf6ed أو rgb(234, 246, 237).",
          "Use a valid color such as #eaf6ed or rgb(234, 246, 237)."
        ]
      };
    }
    if (channels[0] * 0.21 + channels[1] * 0.72 + channels[2] * 0.07 < 155) {
      return {
        error: [
          "اختار درجة أفتح علشان النص يفضل واضح.",
          "Pick a lighter shade so the text stays readable."
        ]
      };
    }
  }
  return { code: `${property}: ${value};` };
}

function checkJs(step: BuildCheckStep, source: string): BuildCheckResult {
  if (step.id === "event") {
    const match = /^button\.addEventListener\s*\(\s*(["'])click\1\s*,\s*(?:\(\s*\)\s*=>|function\s*\(\s*\))\s*\{\s*\}\s*\)\s*;?$/.test(source);
    return match
      ? { code: 'button.addEventListener("click", () => {});' }
      : {
          error: [
            "حط click بين علامتَي التنصيص في أول جزء من addEventListener.",
            "Put click between the quotes in addEventListener’s first argument."
          ]
        };
  }
  if (step.id === "show") {
    const match = /^message\.textContent\s*=\s*(?:"((?:[^"\\\r\n]|\\.)*)"|'((?:[^'\\\r\n]|\\['\\])*)')\s*;?$/.exec(source);
    let location = match?.[2]?.replace(/\\(['\\])/g, "$1").trim();
    if (match?.[1] !== undefined) {
      try {
        location = String(JSON.parse(`"${match[1]}"`)).trim();
      } catch {
        // Keep location undefined on invalid escape sequences.
      }
    }
    return location
      ? { code: `message.textContent = ${JSON.stringify(location)};` }
      : {
          error: [
            "اكتب المكان بين علامتَي التنصيص بعد message.textContent =.",
            "Write the location in quotes after message.textContent =."
          ]
        };
  }
  const variable = step.id === "js-button" ? "button" : "message";
  const id = `details-${variable}`;
  const match = /^(?:const|let)\s+(\w+)\s*=\s*document\.(querySelector|getElementById)\s*\(\s*(["'])(#?[\w-]+)\3\s*\)\s*;?$/.exec(source);
  if (match?.[1] === variable) {
    const selector = (match[2] === "querySelector" ? "#" : "") + id;
    if (match[4] === selector) {
      return { code: `const ${variable} = document.${match[2]}("${selector}");` };
    }
  }
  return {
    error: [
      `اعمل متغير اسمه ${variable} وخليه يختار "#${id}" باستخدام document.querySelector.`,
      `Store ${id} in ${variable} with document.querySelector and a # before the ID.`
    ]
  };
}

export function checkBuildAnswer(step: BuildCheckStep, input: unknown, answers: readonly unknown[]): BuildCheckResult {
  const tooLong: BuildCheckResult = {
    error: ["اكتب جزء الكود المطلوب بس.", "Enter only the code for this step."]
  };
  if (typeof input !== "string" || input.length > maxInputLength) {
    return tooLong;
  }
  const source = input.trim();
  if (!source) {
    return { error: ["جرّب تكتب الكود المطلوب الأول.", "Write the code for the step first."] };
  }
  const result =
    step.kind === "html"
      ? checkHtml(step, source)
      : step.kind === "css"
        ? checkCss(step, source, answers)
        : checkJs(step, source);
  return result.code && result.code.length > maxInputLength ? tooLong : result;
}

export function restoreBuildAnswers(saved: unknown): (string | true)[] {
  if (!Array.isArray(saved)) return [];
  const answers: (string | true)[] = [];
  for (const step of buildSteps.slice(0, saved.length)) {
    const input: unknown = saved[answers.length];
    if (step.kind === "choice" || step.kind === "preview") {
      if (input !== true) break;
      answers.push(true);
    } else {
      const checked = checkBuildAnswer(step, input, answers);
      if (!checked.code) break;
      // Validation is also used when reading checkpoints after a reload.
      answers.push(checked.code);
    }
  }
  return answers;
}

export function buildFiles(answers: readonly unknown[]): BuildFiles {
  const pieces: Record<string, string> = {};
  const styles = new Map<string, string>();
  buildSteps.slice(0, answers.length).forEach((step, index) => {
    const val = answers[index];
    if (typeof val !== "string") return;
    if (step.kind === "css" && step.property) styles.set(step.property, val);
    else pieces[step.id] = val;
  });
  const elements = [pieces["title"], pieces["time"], pieces["button"], pieces["message-slot"]].filter(
    (part): part is string => Boolean(part)
  );
  const container = pieces["container"] || "";
  const html = elements.length
    ? container.replace("</main>", `\n${elements.map(piece => `  ${piece}`).join("\n")}\n</main>`)
    : container;
  const css = styles.size ? `.invite {\n  ${[...styles.values()].join("\n  ")}\n}` : "";
  const eventCode = pieces["event"] || "";
  const interaction = pieces["show"] ? eventCode.replace("{}", `{\n  ${pieces["show"]}\n}`) : eventCode;
  const js = [pieces["js-button"], pieces["js-message"], interaction]
    .filter((part): part is string => Boolean(part))
    .join("\n");
  return { html, css, js };
}

export function makeBuildPage(
  files: BuildFiles,
  { lang, title, previewScript = "", previewStyles = "", previewSetup = "" }: BuildPageOptions
): string {
  const css = [files.css, previewStyles].filter(Boolean).join("\n");
  const js = [files.js, previewScript].filter(Boolean).join("\n;\n");
  // Safely serialize script text without changing operators or string values in it.
  const script = js ? JSON.stringify(js).replace(/</g, "\\u003c") : "";
  return (
    "<!doctype html>\n" +
    `<html lang="${lang}" dir="${lang === "en" ? "ltr" : "rtl"}">\n<head>\n` +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    (previewScript
      ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">\n`
      : "") +
    `<title>${title}</title>\n` +
    (css ? `<style>\n${css}\n</style>\n` : "") +
    `</head>\n<body>\n${files.html}\n` +
    (previewSetup ? `<script>${previewSetup}</script>\n` : "") +
    (script
      ? `<script>{const node=document.createElement('script');node.textContent=${script};document.body.append(node);}</script>\n`
      : "") +
    "</body>\n</html>\n"
  );
}

export function guidedJournalContext(step: BuildStep | null | undefined, stepTitle: string, isDecision = false) {
  const track = step?.phase === "css" ? "css" : step?.phase === "js" ? "js" : "html";
  return {
    track,
    lessonId: "guided-invitation",
    stepId: isDecision ? `${step?.id ?? ""}-decision` : step?.id ?? "",
    publicConcept: stepTitle || "",
    activity: isDecision ? "choice" : step?.kind ?? ""
  };
}

export function classifyGuidedError(
  step: Pick<BuildStep, "kind"> | null | undefined,
  errorPair: readonly unknown[] | null | undefined,
  rawInput = ""
): string {
  if (typeof rawInput === "string" && !rawInput.trim()) return "empty";
  if (typeof rawInput === "string" && rawInput.length > maxInputLength) return "limit";
  const errEn = String(errorPair?.[1] || "");
  if (step?.kind === "html") {
    if (/opening and closing tag|missing closing tag|HTML tags and quotes/i.test(errEn)) return "delimiter";
    if (/opening tag|attribute/i.test(errEn)) return "syntax";
    return "incomplete";
  }
  if (step?.kind === "css") {
    if (/with a colon|directly after a number/i.test(errEn)) return "syntax";
    return "output";
  }
  if (step?.kind === "js") {
    if (/Store .* in /i.test(errEn)) return "name";
    if (/between the quotes in addEventListener/i.test(errEn)) return "syntax";
    return "output";
  }
  return "output";
}
