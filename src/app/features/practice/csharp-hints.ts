import {diagnoseCsharpAttempt as diagnoseLegacy} from "../../../../practice-csharp-coach.js";
import type {Lab} from "../../../../practice-catalog.js";
import type {Step,Result,Pair} from "./lab-model";
interface CoachInput {lab?:Lab;step?:Step;userCode?:string;snippets?:Record<string,string>;attempt?:Result|null;language?:"ar"|"en";stage?:number}
interface HintOption {angle:string;ar:string;en:string;modelLabel:string}
interface HintOptions {stage:number;fallback:Pair;anchors:string[];options:HintOption[];evidence:Record<string,unknown>}
export interface Diagnosis {kind:string;learnerLine:number;learnerColumn:number;pinpointLabel:Pair;summary:Pair;anchors:string[];options:HintOption[];evidence:Record<string,unknown>}
interface NarrationContext {language?:"ar"|"en";anchors?:string[];example?:unknown;prior?:unknown}
// The complex compiler/runtime and output diagnostic rules remain in the shared
// legacy module until separately migrated. The hint construction is native TS.
export function diagnoseCsharpAttempt(input:CoachInput={}):Diagnosis|null {
 return diagnoseLegacy(input) as Diagnosis|null;
}
const clip = (value:unknown, max = 80) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
};

function normalizeExample(example:unknown) {
  if (Array.isArray(example)) return String(example[1] || example[0] || "").trim();
  return String(example || "").trim();
}

function containsSolutionLeak(text:unknown, example:unknown) {
  const ex = normalizeExample(example);
  if (!ex || ex.length < 6) return false;
  const norm = (value:unknown) => String(value || "").replace(/\s+/g, " ").trim();
  const normCand = norm(text);
  const normEx = norm(ex);
  if (normCand.includes(normEx)) return true;
  const noSemi = normEx.replace(/;\s*$/, "").trim();
  if (noSemi.length >= 10 && normCand.includes(noSemi)) return true;
  const compact = (value:unknown) => String(value || "").replace(/\s+/g, "");
  const compactEx = compact(ex);
  if (compactEx.length >= 10 && compact(text).includes(compactEx)) return true;
  return false;
}

function expandTemplate(template:string|undefined, snippets:Record<string,string> = {}) {
  return String(template || "").replace(/\{\{([a-z0-9-]+)\}\}/g, (_, key) => snippets[key] ?? "");
}

function extractTemplateIdentifiers(template:string|undefined, snippets:Record<string,string> = {}) {
  const parts = String(template || "").split("{{edit}}");
  const beforeEdit = expandTemplate(parts[0] || "", snippets);
  const afterEdit = expandTemplate(parts[1] || "", snippets);
  const context = expandTemplate(template, { ...snippets, edit: "" });
  const declared = new Set<string>();
  const ids = new Set<string>();
  const declPatterns = [
    /\b(?:int|string|bool|double|float|decimal|char|var|long)(?:\?|(?:\[\s*,*\s*\])+\??)?\s+([A-Za-z_]\w*)/g,
    /\b(?:List|Dictionary|HashSet|Queue|Stack|IEnumerable|IReadOnlyList|IReadOnlyCollection)\s*<[^<>]+>\??\s+([A-Za-z_]\w*)/g,
    /\b(?:class|record|struct|interface|enum)\s+([A-Za-z_]\w*)/g,
    /\bforeach\s*\(\s*[\w<>?\[\]]+\s+([A-Za-z_]\w*)\s+in\b/g,
    /\b(?:public|private|static|abstract|override)\s+[\w<>?\[\](),\s]+\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/g
  ];
  const collectDecls = (source:string, target:Set<string>) => {
    for (const pattern of declPatterns) {
      for (const match of source.matchAll(pattern)) {
        if (match[1]) target.add(match[1]);
        if (match[2]) {
          for (const param of match[2].split(",")) {
            const name = param.trim().split(/\s+/).at(-1);
            if (name && /^[A-Za-z_]\w*$/.test(name)) target.add(name);
          }
        }
      }
    }
  };
  collectDecls(beforeEdit, declared);
  collectDecls(context, ids);
  const ignored = new Set(["Console", "WriteLine", "Write", "string", "Join", "int", "bool", "double", "decimal", "return", "new", "var", "null", "true", "false", "record", "class", "struct", "public", "private", "static", "void", "override", "abstract", "if", "else"]);
  const expected = new Set<string>();
  for (const match of afterEdit.matchAll(/\bConsole\.Write(?:Line)?\s*\(([^;)]+)\)/g)) {
    for (const token of match[1].matchAll(/(?<![.\w])([A-Za-z_]\w*)\b/g)) {
      const name = token[1];
      if (!ignored.has(name) && !declared.has(name)) expected.add(name);
    }
  }
  for (const match of afterEdit.matchAll(/\b([A-Za-z_]\w*)\b/g)) {
    if (!ignored.has(match[1])) ids.add(match[1]);
  }
  return { context, templateVars: [...ids], declaredVars: [...declared], expectedVars: [...expected] };
}

export function buildCsharpHintOptions({ lab, step, userCode = "", snippets = {}, attempt = null, stage = 1 }:CoachInput = {}):HintOptions {
  const isChoice = step?.kind === "choice";
  const taskAr = String(step?.task?.[0] || lab?.goal?.[0] || "");
  const taskEn = String(step?.task?.[1] || lab?.goal?.[1] || "");
  const hintAr = String(step?.hint?.[0] || taskAr);
  const hintEn = String(step?.hint?.[1] || taskEn);
  const detailAr = String(step?.detailHint?.[0] || "");
  const detailEn = String(step?.detailHint?.[1] || "");

  if (isChoice) {
    const goalAr = String(lab?.goal?.[0] || "");
    const goalEn = String(lab?.goal?.[1] || "");
    const firstFallback:Pair = [hintAr, hintEn];
    const secondFallback:Pair = [
      detailAr || `قارن الاختيارات بهدف التمرين: ${goalAr || taskAr}`,
      detailEn || `Compare each option against the exercise goal: ${goalEn || taskEn}`
    ];
    const fallback = stage === 1 ? firstFallback : secondFallback;
    const options = stage === 1 ? [
      { angle: "concept", ar: hintAr, en: hintEn, modelLabel: "Focus on the core rule in the question" },
      { angle: "goal", ar: `اربط السؤال بهدف التمرين: ${clip(goalAr || taskAr, 110)}.`, en: `Connect the question to the goal: ${clip(goalEn || taskEn, 110)}.`, modelLabel: "Connect the decision to the exercise goal" },
      { angle: "eliminate", ar: "استبعد الاختيار اللي بيعكس المطلوب أو يثبّت قيمة مفروض تتغير.", en: "Eliminate the option that reverses the task or fixes a changing value.", modelLabel: "Eliminate the distractor option" }
    ] : [
      { angle: "detail", ar: secondFallback[0], en: secondFallback[1], modelLabel: "Give a sharp comparison without naming the exact option" },
      { angle: "trace", ar: `اسأل نفسك: لو نفّذت الاختيار ده، هل يحقق «${clip(taskAr, 90)}»؟`, en: `Ask: if you pick this option, does it directly achieve «${clip(taskEn, 90)}»?`, modelLabel: "Trace the effect of choosing the option" },
      { angle: "boundary", ar: `${hintAr} اختار الوصف المطابق للدور المطلوب في الخطوة.`, en: `${hintEn} Pick the option matching that exact role.`, modelLabel: "Clarify the exact role required" }
    ];
    return {
      stage,
      fallback,
      anchors: ["اختيار", "هدف", "سؤال", "option", "goal", "question"],
      options,
      evidence: { kind: "choice", stage, task: clip(taskEn, 120) }
    };
  }

  // Coding step (step.kind === "csharp")
  const code = String(userCode || "");
  const exampleText = normalizeExample(step?.example || step?.canonical);
  const { templateVars, declaredVars, expectedVars } = extractTemplateIdentifiers(step?.template, snippets);
  const diag = attempt ? diagnoseCsharpAttempt({ lab, step, userCode: code, snippets, attempt }) : null;
  const sampleIn = clip(step?.cases?.[0]?.input ?? "", 32);
  const sampleOut = clip(step?.cases?.[0]?.output ?? "", 32);

  if (diag) {
    const contextExtraAr = detailAr
      ? ` ${detailAr}`
      : templateVars.length
        ? ` تأكد من استخدام المتغيّرات المتاحة (${templateVars.slice(0, 3).join("، ")}).`
        : ` راجع السطر ${diag.learnerLine} مقارنةً بالمطلوب: ${clip(taskAr, 80)}`;
    const contextExtraEn = detailEn
      ? ` ${detailEn}`
      : templateVars.length
        ? ` Check how the line uses the surrounding variables (${templateVars.slice(0, 3).join(", ")}).`
        : ` Check line ${diag.learnerLine} against the task: ${clip(taskEn, 80)}`;
    const fallback:Pair = stage === 1
      ? [
        `ركّز على ${diag.pinpointLabel[0]}: ${diag.summary[0]}`,
        `Focus on ${diag.pinpointLabel[1]}: ${diag.summary[1]}`
      ]
      : [
        `${diag.options[2].ar}${contextExtraAr}`,
        `${diag.options[2].en}${contextExtraEn}`
      ];
    const options = stage === 1 ? [
      { angle: "error-focus", ar: fallback[0], en: fallback[1], modelLabel: "Focus on the pinpointed error line and category" },
      { angle: "error-trace", ar: diag.options[1].ar, en: diag.options[1].en, modelLabel: "Trace why the learner's current code failed" },
      { angle: "task-link", ar: `${hintAr} (في السطر ${diag.learnerLine})`, en: `${hintEn} (check line ${diag.learnerLine})`, modelLabel: "Link the step hint to the failing line" }
    ] : [
      { angle: "pinpoint-fix", ar: diag.options[2].ar, en: diag.options[2].en, modelLabel: "Give the targeted fix direction for the failing expression" },
      { angle: "concrete-case", ar: `${diag.options[2].ar} اختبرها على مدخل مثل «${sampleIn || "الحالة الأولى"}» لتطلع «${sampleOut}».`, en: `${diag.options[2].en} Test with input «${sampleIn || "case 1"}» to get «${sampleOut}».`, modelLabel: "Verify against a concrete test case" },
      { angle: "detail-combined", ar: fallback[0], en: fallback[1], modelLabel: "Combine the pinpointed fix with the step's detailed guidance" }
    ];
    return {
      stage,
      fallback,
      anchors: [...new Set([...diag.anchors, ...templateVars.slice(0, 3)])],
      options,
      evidence: { ...diag.evidence, stage }
    };
  }

  // No failed attempt yet (or code edited since last attempt)
  const varHintPartsAr:string[] = [];
  const varHintPartsEn:string[] = [];
  if (declaredVars.length) {
    varHintPartsAr.push(`المتغيّرات الجاهزة قبل كودك: ${declaredVars.slice(0, 4).join("، ")}.`);
    varHintPartsEn.push(`Variables declared before your code: ${declaredVars.slice(0, 4).join(", ")}.`);
  }
  if (expectedVars.length) {
    varHintPartsAr.push(`المتغيّر المطلوب تعريفه ليستخدمه الكود بعدك: ${expectedVars.slice(0, 2).join("، ")}.`);
    varHintPartsEn.push(`Variable the code below expects you to define: ${expectedVars.slice(0, 2).join(", ")}.`);
  }
  const varHintAr = varHintPartsAr.join(" ") || "راجع الكود المحيط لمعرفة الأسماء المتاحة.";
  const varHintEn = varHintPartsEn.join(" ") || "Check the surrounding code for available names.";

  const hasTypedCode = code.trim().length > 0 && code.trim() !== String(step?.starter || "").trim();
  const stage1Ar = hasTypedCode
    ? `${hintAr} ${varHintAr}`
    : hintAr;
  const stage1En = hasTypedCode
    ? `${hintEn} ${varHintEn}`
    : hintEn;

  const caseHintAr = sampleOut
    ? `مع أول مدخل («${sampleIn || "بدون مدخل"}») المفروض الناتج يكون «${sampleOut}».`
    : "";
  const caseHintEn = sampleOut
    ? `For the first input («${sampleIn || "none"}»), the expected output is «${sampleOut}».`
    : "";

  const stage2Ar = [detailAr || hintAr, varHintAr, caseHintAr].filter(Boolean).join(" ");
  const stage2En = [detailEn || hintEn, varHintEn, caseHintEn].filter(Boolean).join(" ");

  const constructNudge = (() => {
    if (/\bConsole\.WriteLine\s*\(\s*\$"/.test(exampleText) && !/\$"/.test(code)) {
      return ["ابدأ النص بـ $ عشان تحط المتغيّر جوّه { }.", 'Start the string with $ so you can embed variables inside { }.'];
    }
    if (/\.Trim\s*\(/.test(exampleText) && !/\.Trim/.test(code)) {
      return ["استعمل .Trim() لتنظيف المسافات من الطرفين.", "Use .Trim() to remove leading and trailing spaces."];
    }
    if (/\breturn\b/.test(exampleText) && !/\breturn\b/.test(code)) {
      return ["الدالة محتاجة كلمة return عشان ترجّع النتيجة.", "The method needs return to pass back its result."];
    }
    if (/\bforeach\b|\bfor\b|\bwhile\b/.test(exampleText) && !/\b(?:foreach|for|while)\b/.test(code)) {
      return ["استخدم حلقة تكرار تمر على العناصر بالترتيب.", "Use a loop to process the items in sequence."];
    }
    if (/\bif\b/.test(exampleText) && !/\bif\b/.test(code)) {
      return ["ابدأ بشرط if يختبر القيمة عند الحد المطلوب.", "Start with an if condition checking the boundary."];
    }
    return [
      `ركّز في المطلوب: ${clip(taskAr, 100)}`,
      `Focus on the goal: ${clip(taskEn, 100)}`
    ];
  })();

  const fallback:Pair = stage === 1 ? [stage1Ar, stage1En] : [stage2Ar, stage2En];
  const options = stage === 1 ? [
    { angle: "direction", ar: stage1Ar, en: stage1En, modelLabel: "Give the directional hint using surrounding names" },
    { angle: "construct", ar: constructNudge[0], en: constructNudge[1], modelLabel: "Name the C# construct needed without giving the solution" },
    { angle: "task-check", ar: `اقرأ المطلوب خطوة بخطوة: ${clip(taskAr, 100)}`, en: `Break down the task: ${clip(taskEn, 100)}`, modelLabel: "Reframe the task as a small concrete edit" }
  ] : [
    { angle: "specific", ar: stage2Ar, en: stage2En, modelLabel: "Give specific variables and expected case output" },
    { angle: "construct-case", ar: `${constructNudge[0]} ${caseHintAr}`.trim(), en: `${constructNudge[1]} ${caseHintEn}`.trim(), modelLabel: "Pair the required C# construct with the first test case" },
    { angle: "context-vars", ar: `${varHintAr} ${detailAr || constructNudge[0]}`, en: `${varHintEn} ${detailEn || constructNudge[1]}`, modelLabel: "Focus on how the surrounding template uses the learner's edit" }
  ];

  // Guard against any accidental verbatim solution leak (without collapsing authored hint text)
  const sanitized = (text:string, fallbackText:string) => (exampleText && String(text || "").includes(exampleText)) ? fallbackText : text;
  for (const opt of options) {
    opt.ar = sanitized(opt.ar, hintAr);
    opt.en = sanitized(opt.en, hintEn);
  }
  fallback[0] = sanitized(fallback[0], hintAr);
  fallback[1] = sanitized(fallback[1], hintEn);

  return {
    stage,
    fallback,
    anchors: [...new Set([...templateVars.slice(0, 5), "السطر", "متغيّر", "المتغير", "قيمة", "ناتج", "C#", "variable", "value", "output"])],
    options,
    evidence: {
      kind: "hint",
      stage,
      templateVars: templateVars.slice(0, 5),
      sampleInput: sampleIn,
      sampleOutput: sampleOut
    }
  };
}

export function usableCsharpNarration(text:unknown, { language = "ar", anchors = [], example = "", prior = [] }:NarrationContext = {}):boolean {
  if (typeof text !== "string") return false;
  const candidate = text.trim();
  if (candidate.length < 25 || candidate.length > 360) return false;
  if (/<\/?[a-z][a-z0-9-]*\b[^>]*>|```|https?:|\b(?:eval|fetch)\s*\(|\r|\n/i.test(candidate)) return false;
  if (candidate.split(/\s+/u).length > 80) return false;
  if (/(.{12,})\1{2}/u.test(candidate)) return false;
  if (containsSolutionLeak(candidate, example)) return false;

  const letters = candidate.match(/\p{Letter}/gu)?.length || 0;
  const arabicLetters = [...candidate].filter(ch => /\p{Script=Arabic}/u.test(ch) && /\p{Letter}/u.test(ch)).length;

  if (language === "en") {
    if (arabicLetters > 0 || letters < 15) return false;
  } else {
    const arabicWords = new Set(candidate.match(/\p{Script=Arabic}+/gu));
    const nonIdentifierText = candidate.replace(/[A-Za-z_][A-Za-z0-9_.]*/g, " ");
    const nonIdLetters = nonIdentifierText.match(/\p{Letter}/gu)?.length || 0;
    const asciiTokens = candidate.match(/[A-Za-z_][A-Za-z0-9_.]*/g) || [];
    if (arabicLetters < 12 || arabicWords.size < 3) return false;
    if (nonIdLetters === 0 || arabicLetters < nonIdLetters * 0.66) return false;
    if (asciiTokens.length > arabicWords.size + 4) return false;
  }

  const canonical = (value:unknown) => String(value || "").replace(/[\s\p{Punctuation}]/gu, "").toLowerCase();
  const priorList = Array.isArray(prior) ? prior : [prior];
  if (priorList.some(item => typeof item === "string" && item.trim() && canonical(item) === canonical(candidate))) return false;

  const anchorList = Array.isArray(anchors) ? anchors.filter(a => typeof a === "string" && a.trim().length >= 2) : [];
  if (anchorList.length > 0) {
    const lower = candidate.toLowerCase();
    if (!anchorList.some(anchor => lower.includes(anchor.toLowerCase()))) return false;
  }

  return true;
}
