import { buildSteps } from "./guided-web-steps.js";

export const maxInputLength = 600;
const punctuation = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

function checkHtml(step, source) {
  const invalid = {
    error: ["اكتب عنصر " + step.tag + " واحد بوسم فتح ووسم قفل.", "Write one " + step.tag + " element with an opening and closing tag."]
  };
  const tagPattern = new RegExp("^<" + step.tag + "\\b[\\s\\S]*</" + step.tag + "\\s*>$", "i");
  if (!tagPattern.test(source)) return invalid;
  const template = document.createElement("template");
  template.innerHTML = source;
  const element = template.content.firstElementChild;
  if (element?.localName !== step.tag
    || Array.from(template.content.childNodes).some(node => node !== element && (node.nodeType !== 3 || node.textContent.trim()))
    || Array.from(element.childNodes).some(node => node.nodeType !== 3)) return invalid;

  const [name, value] = step.attribute || [];
  if (name && element.getAttribute(name) !== value) {
    return { error: ["اكتب " + name + '="' + value + '" في وسم الفتح.', 'Put ' + name + '="' + value + '" in the opening tag.'] };
  }
  if (Array.from(element.attributes).some(attr => attr.name !== name
    && !(step.tag === "button" && attr.name === "type" && attr.value.toLowerCase() === "button"))) {
    return { error: ["استخدم الخصائص المطلوبة في الخطوة الحالية فقط.", "Use just the attributes for this step."] };
  }
  const content = element.textContent.trim();
  if (step.text === "required" && !content) {
    return { error: ["اكتب النص اللي هيظهر بين الوسمين.", "Write the visible text between the tags."] };
  }
  if (step.text === "empty" && content) {
    return { error: ["سيب المساحة بين الوسمين فاضية دلوقتي.", "Leave the space between the tags empty for now."] };
  }
  const attribute = name ? ' ' + name + '="' + value + '"' : "";
  const type = step.tag === "button" ? ' type="button"' : "";
  // Serialize only the known element, attributes and literal text.
  const safeText = content.replace(/[&<>]/g, char => punctuation[char]);
  return { code: "<" + step.tag + attribute + type + ">" + safeText + "</" + step.tag + ">" };
}

function checkCss(step, source, answers) {
  const match = /^([a-z-]+)\s*:\s*([^;{}]+?)\s*;?$/i.exec(source);
  if (match?.[1].toLowerCase() !== step.property) {
    return { error: ["اكتب " + step.property + " وحط نقطتين قبل القيمة في نفس السطر.", "Write one declaration for " + step.property + " with a colon before the value."] };
  }
  const value = match[2].trim().toLowerCase().replace(/\s+/g, " ");
  if (step.allowed && !step.allowed.includes(value)) {
    return { error: ["جرّب القيمة " + step.allowed[0] + ".", "Try the value " + step.allowed[0] + "."] };
  }
  if (step.unit) {
    const numericValue = /^(\d+(?:\.\d+)?)(%|px)$/.exec(value);
    if (numericValue?.[2] !== step.unit) {
      return { error: ["اكتب رقم وبعده " + step.unit + " مباشرة.", "Put " + step.unit + " directly after a number."] };
    }
    const amount = Number(numericValue[1]);
    if (step.range && (amount < step.range[0] || amount > step.range[1])) {
      const range = step.range.map(limit => limit + step.unit).join(" – ");
      return { error: ["جرّب قيمة في النطاق " + range + ".", "Try a value in the range " + range + "."] };
    }
    if (step.id === "adjust") {
      const initial = answers[buildSteps.findIndex(item => item.id === "padding")];
      const previous = parseFloat(initial?.split(":")[1]);
      if (amount < 8 || !(amount < previous)) {
        return { error: ["اختار قيمة أقل من " + previous + "px وعلى الأقل 8px.", "Choose a value below " + previous + "px and at least 8px."] };
      }
    }
  }
  if (step.property === "background-color") {
    const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value)?.[1];
    if (!hex) return { error: ["اكتب لون سداسي يبدأ بـ # مثل #eaf6ed.", "Use a hex color starting with #, such as #eaf6ed."] };
    const channels = (hex.length === 3 ? [...hex].map(char => char + char) : hex.match(/../g)).map(char => parseInt(char, 16));
    if (channels[0] * .21 + channels[1] * .72 + channels[2] * .07 < 155) {
      return { error: ["اختار درجة أفتح علشان النص يفضل واضح.", "Pick a lighter shade so the text stays readable."] };
    }
  }
  return { code: step.property + ": " + value + ";" };
}

function checkJs(step, source) {
  if (step.id === "event") {
    const match = /^button\.addEventListener\s*\(\s*(["'])click\1\s*,\s*(?:\(\s*\)\s*=>|function\s*\(\s*\))\s*\{\s*\}\s*\)\s*;?$/.test(source);
    return match ? { code: 'button.addEventListener("click", () => {});' } : {
      error: ["حط click بين علامتَي التنصيص في أول جزء من addEventListener.", "Put click between the quotes in addEventListener’s first argument."]
    };
  }
  if (step.id === "show") {
    const match = /^message\.textContent\s*=\s*(?:"((?:[^"\\\r\n]|\\.)*)"|'((?:[^'\\\r\n]|\\['\\])*)')\s*;?$/.exec(source);
    let location = match?.[2]?.replace(/\\(['\\])/g, "$1").trim();
    if (match?.[1] !== undefined) {
      try { location = JSON.parse('"' + match[1] + '"').trim(); } catch {}
    }
    return location ? { code: "message.textContent = " + JSON.stringify(location) + ";" } : {
      error: ["اكتب المكان بين علامتَي التنصيص بعد message.textContent =.", "Write the location in quotes after message.textContent =."]
    };
  }
  const variable = step.id === "js-button" ? "button" : "message";
  const id = "details-" + variable;
  const match = /^(?:const|let)\s+(\w+)\s*=\s*document\.(querySelector|getElementById)\s*\(\s*(["'])(#?[\w-]+)\3\s*\)\s*;?$/.exec(source);
  if (match?.[1] === variable) {
    const selector = (match[2] === "querySelector" ? "#" : "") + id;
    if (match[4] === selector) return { code: "const " + variable + " = document." + match[2] + '("' + selector + '");' };
  }
  return { error: [
    "اعمل متغير اسمه " + variable + ' وخليه يختار "#' + id + '" باستخدام document.querySelector.',
    "Store " + id + " in " + variable + " with document.querySelector and a # before the ID."
  ] };
}

export function checkBuildAnswer(step, input, answers) {
  const tooLong = { error: ["اكتب جزء الكود المطلوب بس.", "Enter only the code for this step."] };
  if (typeof input !== "string" || input.length > maxInputLength) {
    return tooLong;
  }
  const source = input.trim();
  if (!source) return { error: ["جرّب تكتب الكود المطلوب الأول.", "Write the code for the step first."] };
  const result = step.kind === "html" ? checkHtml(step, source)
    : step.kind === "css" ? checkCss(step, source, answers)
    : checkJs(step, source);
  return result.code?.length > maxInputLength ? tooLong : result;
}

export function restoreBuildAnswers(saved) {
  if (!Array.isArray(saved)) return [];
  const answers = [];
  for (const step of buildSteps.slice(0, saved.length)) {
    const input = saved[answers.length];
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

export function buildFiles(answers) {
  const pieces = {};
  const styles = new Map();
  buildSteps.slice(0, answers.length).forEach((step, index) => {
    if (step.kind === "css") styles.set(step.property, answers[index]);
    else pieces[step.id] = answers[index];
  });
  const elements = [pieces.title, pieces.time, pieces.button, pieces["message-slot"]].filter(Boolean);
  const html = elements.length
    ? pieces.container.replace("</main>", "\n" + elements.map(piece => "  " + piece).join("\n") + "\n</main>")
    : pieces.container || "";
  const css = styles.size ? ".invite {\n  " + [...styles.values()].join("\n  ") + "\n}" : "";
  const interaction = pieces.show ? pieces.event.replace("{}", "{\n  " + pieces.show + "\n}") : pieces.event;
  const js = [pieces["js-button"], pieces["js-message"], interaction].filter(Boolean).join("\n");
  return { html, css, js };
}

export function makeBuildPage(files, { lang, title, previewScript = "", previewStyles = "", previewSetup = "" }) {
  const css = [files.css, previewStyles].filter(Boolean).join("\n");
  const js = [files.js, previewScript].filter(Boolean).join("\n;\n");
  // Safely serialize script text without changing operators or string values in it.
  const script = js && JSON.stringify(js).replace(/</g, "\\u003c");
  return "<!doctype html>\n" +
    '<html lang="' + lang + '" dir="' + (lang === "en" ? "ltr" : "rtl") + '">\n<head>\n' +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    (previewScript ? '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">\n' : "") +
    "<title>" + title + "</title>\n" +
    (css ? "<style>\n" + css + "\n</style>\n" : "") + "</head>\n<body>\n" + files.html + "\n" +
    (previewSetup ? "<script>" + previewSetup + "</script>\n" : "") +
    (script ? "<script>{const node=document.createElement('script');node.textContent=" + script +
      ";document.body.append(node);}</script>\n" : "") + "</body>\n</html>\n";
}

export function guidedJournalContext(step, stepTitle, isDecision = false) {
  const track = step?.phase === "css" ? "css" : step?.phase === "js" ? "js" : "html";
  return {
    track,
    lessonId: "guided-invitation",
    stepId: isDecision ? step.id + "-decision" : step.id,
    publicConcept: stepTitle || "",
    activity: isDecision ? "choice" : step.kind
  };
}

export function classifyGuidedError(step, errorPair, rawInput = "") {
  if (typeof rawInput === "string" && !rawInput.trim()) return "empty";
  if (typeof rawInput === "string" && rawInput.length > maxInputLength) return "limit";
  const errEn = String(errorPair?.[1] || "");
  if (step?.kind === "html") {
    if (/opening and closing tag/i.test(errEn)) return "delimiter";
    if (/opening tag|attributes/i.test(errEn)) return "syntax";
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
