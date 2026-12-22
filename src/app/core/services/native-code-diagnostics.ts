import { analyzeLineDiff, diagnoseLanguageMistake, evaluateCode } from "./smart-code-engine";
import { diagnoseSemanticLogic } from "./semantic-logic-diagnostics";
import { retrievedHint } from "../../features/lessons/hint-knowledge";
import { identify, type Topic } from "../../features/adaptive/adaptive";

export type CoachingStyle = "visual" | "steps" | "example";

export interface DiagnosticAttemptInput {
  profile: string;
  track: string;
  kind: string;
  task: string;
  attemptKey?: string;
  line?: number;
  excerpt?: string;
  observed?: readonly [string, string];
  userCode?: string;
  beforeCode?: string;
  targetCode?: string;
  stepFrom?: string;
  stepTo?: string;
}

export interface NativeCodeDiagnosis {
  detected: boolean;
  kind: string;
  ruleId: string | null;
  lineNumber: number | null;
  snippet: string;
  skill: Topic | null;
  tier1: readonly [string, string];
  tier2: readonly [string, string];
  styles: Record<CoachingStyle, readonly [string, string]>;
  visualDiagram: readonly [string, string] | null;
  analogy: readonly [string, string] | null;
}

function normalizeLanguage(track: string): string {
  const t = (track || "").toLowerCase();
  if (t === "database") return "sql";
  if (t === "js" || t === "javascript") return "javascript";
  return t;
}

function clip(text: string | undefined, max = 56): string {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
}

function fallbackByKind(track: string, kind: string, line?: number): {
  primary: readonly [string, string];
  secondary: readonly [string, string];
  trace: readonly [string, string];
} {
  const focus: readonly [string, string] = line
    ? [`راجع السطر ${line} وحده وقارنه بالمطلوب.`, `Inspect line ${line} alone and compare it with the task.`]
    : ["راجع آخر تعديل أضفته فقط قبل إعادة التشغيل.", "Inspect only your most recent edit before running again."];

  const trace: readonly [string, string] =
    track === "database"
      ? ["اختر صفًا واحدًا وتتبّع كيف يتغيّر في كل جزء من الاستعلام (FROM ← WHERE ← SELECT).", "Pick one row and trace it through each SQL clause (FROM → WHERE → SELECT)."]
      : track === "angular"
        ? ["تأكّد من اسم الملف ثم تتبّع القيمة من خصائص المكوّن إلى القالب.", "Verify the target file, then trace the value from the component property into the template."]
        : track === "csharp" || track === "js"
          ? ["تتبّع متغيرًا واحدًا من لحظة تعريفه وحتى طباعته أو استخدامه في الشرط.", "Trace one variable from its declaration to where it is checked or printed."]
          : ["حدّد العنصر المطلوب وتوقّع أثر تعديلك الأخير عليه مباشرة.", "Locate the target element and predict the exact effect of your last edit."];

  const byError: Record<string, readonly [string, string]> = {
    syntax: ["راجع علامات الفتح والإغلاق والفواصل قبل موضع الخطأ مباشرة.", "Check opening/closing delimiters, quotes, or semicolons immediately before the error."],
    name: ["طابق اسم المتغير أو الخاصية أو العمود حرفًا بحرف مع تعريفه.", "Match the variable, property, or column name character by character with its definition."],
    type: ["راجع توافق نوع القيمة مع النوع المصرّح به (مثل string مقابل number) أو مع نوع معامل الدالة.", "Check that the value's type matches the declared type (for example, string vs. number) or the expected parameter type."],
    logic: ["الصياغة سليمة، لكن الشرط أو ترتيب الحساب ينتج سلوكًا مختلفًا؛ تتبّع القيم خطوة بخطوة على مثال واحد.", "The syntax is valid, but the condition or calculation order produces a different behavior; trace one concrete input step by step."],
    unchanged: ["غيّر القيمة المطلوبة نفسها مع الإبقاء على بقية المثال سليمًا.", "Update the requested value itself while keeping the rest of the example intact."],
    output: ["قارن أول فرق ظهر بين الناتج الفعلي والمطلوب، وعدّل سببًا واحدًا فقط.", "Compare the first difference between your output and the expected output; change one thing at a time."],
    concept: ["استبعد خيارًا يتعارض مع مثال الدرس قبل أن تختار إجابة أخرى.", "Eliminate one option that contradicts the lesson example before choosing again."],
    input: ["راجع ترتيب قراءة المدخلات؛ كل قراءة تأخذ القيمة التالية بالترتيب.", "Check the input read order; each read consumes the next provided value."],
    order: ["قارن ترتيب أول صفّين في الناتج بالترتيب المطلوب (تصاعدي أم تنازلي).", "Compare the order of the first two output rows against the target direction (ASC vs DESC)."],
    extra: ["حدّد أول صف زائد ظهر في الناتج وراجع شرط التصفية الذي سمح بمروره.", "Find the first extra row in your result and review the filter condition that let it pass."],
    incomplete:
      track === "html"
        ? ["حدّد الوسم أو الخاصية الناقصة وقارنها بمثال الدرس دون إعادة كتابة الصفحة.", "Locate the missing tag or attribute and compare it with the lesson example."]
        : track === "css"
          ? ["راجع المحدّد والخاصية المطلوبة وقيمتها؛ عدّل سطرًا واحدًا ثم تحقّق.", "Inspect the selector, required CSS property, and value one line at a time."]
          : track === "js"
            ? ["حدّد التعليمة الناقصة وتتبّع أثرها على الناتج النهائي.", "Locate the missing JavaScript statement and trace its effect on the output."]
            : track === "database"
              ? ["حدّد الجزء الناقص من الاستعلام وقارن الأعمدة والصفوف المتوقعة.", "Identify the missing SQL clause and compare the expected columns and rows."]
              : track === "csharp"
                ? ["راجع التعريف أو التعليمة غير المكتملة في موضع الخطأ فقط.", "Inspect the unfinished declaration or statement at the reported line." ]
                : ["راجع اسم الحقل المطلوب ونوعه داخل التعريف وأكمل جسم الدالة قبل التحقق.", "Check the required field names and types in the declaration and complete the body."],
    snippet: ["قارن المقطع المطلوب بالكود الفعلي داخل الملف المحدّد خارج التعليقات.", "Compare the required snippet with active code (outside comments) in the target file."]
  };

  return {
    primary: Object.hasOwn(byError, kind) ? byError[kind] : byError["output"],
    secondary: kind === "concept"
      ? ["توقّع أثر كل اختيار على الناتج قبل أن تقرر.", "Predict the effect of each choice before deciding."]
      : focus,
    trace
  };
}

function buildEnglishDiagnosis(
  track: string,
  diagKind: string,
  lineNumber: number,
  userLine: string,
  expectedLine: string,
  stepFrom?: string,
  stepTo?: string
): { tier1: string; tier2: string } {
  const snippet = clip(userLine, 44);
  if (diagKind === "typo") {
    return {
      tier1: `Line ${lineNumber}: there looks like a spelling typo in \`${snippet}\`. Check keyword, tag, or property spelling character by character.`,
      tier2: expectedLine
        ? `Compare line ${lineNumber} (\`${snippet}\`) carefully against the required keyword/property name for this step.`
        : `Re-read the identifier or property name on line ${lineNumber} (\`${snippet}\`) and fix the misspelled characters.`
    };
  }
  if (diagKind === "syntax") {
    return {
      tier1: `Line ${lineNumber}: syntax issue near \`${snippet}\` (check missing closing tag, bracket, quote, colon, or semicolon).`,
      tier2: `Look right at the start and end of line ${lineNumber} (\`${snippet}\`) to verify every delimiter is properly paired and closed.`
    };
  }
  if (diagKind === "scope") {
    return {
      tier1: `Line ${lineNumber}: check whether the symbol or clause in \`${snippet}\` is declared in the right scope for ${track.toUpperCase()}.`,
      tier2: `Trace where each identifier in line ${lineNumber} is declared before it is referenced.`
    };
  }
  if (diagKind === "unchanged") {
    return {
      tier1: `Line ${lineNumber} is still unchanged (\`${snippet}\`). Apply the requested edit directly on this line.`,
      tier2: stepFrom
        ? `Locate \`${clip(stepFrom, 32)}\` on line ${lineNumber} and update it according to the step instruction.`
        : `Modify line ${lineNumber} to satisfy the task requirement without removing surrounding code.`
    };
  }
  return {
    tier1: `Line ${lineNumber}: \`${snippet}\` differs from what this step expects — focus on this line alone.`,
    tier2: stepFrom && stepTo
      ? `Check line ${lineNumber}: did you replace \`${clip(stepFrom, 28)}\` with the required value while keeping the rest of the line intact?`
      : `Inspect line ${lineNumber} (\`${snippet}\`) and verify its exact structure and value against the task.`
  };
}

function buildStyleExplanations(
  attempt: DiagnosticAttemptInput,
  lineNumber: number | null,
  userSnippet: string,
  nextToken: string,
  knowledgeVisual: readonly [string, string] | null,
  traceFallback: readonly [string, string]
): Record<CoachingStyle, readonly [string, string]> {
  const lineTagAr = lineNumber ? `السطر ${lineNumber}` : "موضع التعديل";
  const lineTagEn = lineNumber ? `Line ${lineNumber}` : "Target edit";
  const clipped = clip(userSnippet, 42);

  const visualAr = knowledgeVisual
    ? `خريطة سريعة: ${knowledgeVisual[0]}${clipped ? ` · كودك في ${lineTagAr}: «${clipped}»` : ""}`
    : clipped
      ? `خريطة الفحص (${lineTagAr}): كودك الحالي «${clipped}» ← قارن العنصر/القيمة المطلوبة ← شغّل وتأكد من النتيجة.`
      : `خريطة الفحص: المطلوب في الخطوة ← آخر سطر عدّلته ← الناتج الفعلي.`;

  const visualEn = knowledgeVisual
    ? `Visual map: ${knowledgeVisual[1]}${clipped ? ` · Your code (${lineTagEn}): “${clipped}”` : ""}`
    : clipped
      ? `Visual check (${lineTagEn}): Current code “${clipped}” → compare required token/value → run & verify output.`
      : `Visual check: Task goal → your latest line change → observed output.`;

  const stepsAr =
    attempt.track === "database"
      ? `يا كمبيوتر (خطوة بخطوة): 1) افتح الجدول في FROM. 2) طبّق شرط التصفية أو الربط على صف واحد. 3) تحقّق إن الأعمدة والترتيب في ${lineTagAr} تطابق المطلوب.`
      : attempt.track === "js" || attempt.track === "csharp"
        ? `يا كمبيوتر (خطوة بخطوة): 1) اقرأ القيمة الابتدائية قبل ${lineTagAr}. 2) نفّذ ${lineTagAr} يدويًا على قيمة واحدة. 3) قارن القيمة الناتجة بالمطلوب في الخطوة.`
        : attempt.track === "angular"
          ? `يا كمبيوتر (خطوة بخطوة): 1) تأكّد إنك في الملف الصحيح. 2) راجع التعريف والنوع في ${lineTagAr}. 3) تأكّد إن القالب يقرأ نفس الاسم تمامًا.`
          : `يا كمبيوتر (خطوة بخطوة): 1) اقرأ ${lineTagAr} من البداية للنهاية. 2) تأكّد من اسم الوسم/الخاصية وعلامات الإغلاق. 3) شغّل المعاينة وقارن الأثر المباشر.`;

  const stepsEn =
    attempt.track === "database"
      ? `Step-by-step trace: 1) Start from the table in FROM. 2) Apply the filter/join to a single row. 3) Verify columns and ordering on ${lineTagEn}.`
      : attempt.track === "js" || attempt.track === "csharp"
        ? `Step-by-step trace: 1) Note the starting value before ${lineTagEn}. 2) Execute ${lineTagEn} mentally for one iteration/value. 3) Compare the outcome with the expected output.`
        : attempt.track === "angular"
          ? `Step-by-step trace: 1) Confirm you are editing the target file. 2) Check the declaration and type on ${lineTagEn}. 3) Verify the template references the exact same symbol.`
          : `Step-by-step trace: 1) Read ${lineTagEn} from start to finish. 2) Check the tag/property name and closing punctuation. 3) Run the preview and verify the visible change.`;

  const exampleAr = nextToken
    ? `مقارنة سريعة (${lineTagAr}): ركّز على المقطع الذي يبدأ بـ «${clip(nextToken, 24)}» — جرّب تعديل هذا الجزء وحده ثم اضغط تحقق.`
    : attempt.stepFrom
      ? `مقارنة سريعة (${lineTagAr}): راجع استبدال «${clip(attempt.stepFrom, 28)}» بالمطلوب دون تغيير باقي السطر.`
      : `مقارنة سريعة (${lineTagAr}): ${traceFallback[0]}`;

  const exampleEn = nextToken
    ? `Quick comparison (${lineTagEn}): focus on the token around “${clip(nextToken, 24)}” — adjust just that piece and re-check.`
    : attempt.stepFrom
      ? `Quick comparison (${lineTagEn}): check replacing “${clip(attempt.stepFrom, 28)}” with the requested value while keeping the rest unchanged.`
      : `Quick comparison (${lineTagEn}): ${traceFallback[1]}`;

  return {
    visual: [visualAr, visualEn],
    steps: [stepsAr, stepsEn],
    example: [exampleAr, exampleEn]
  };
}

export function diagnoseCodeAttempt(attempt: DiagnosticAttemptInput): NativeCodeDiagnosis {
  const skill = identify(attempt.track, attempt.task);
  const lang = normalizeLanguage(attempt.track);
  const knowledge = retrievedHint(attempt.track, attempt.observed);
  const observed = attempt.observed?.map(text => text.trim().slice(0, 400));
  const hasObserved = !!(observed && observed[0] && observed[1]);
  const fallback = fallbackByKind(attempt.track, attempt.kind, attempt.line);

  const userCode = (attempt.userCode ?? attempt.excerpt ?? "").trim();
  const beforeCode = attempt.beforeCode ?? "";
  const targetCode = attempt.targetCode ?? "";

  let detected = false;
  let diagKind = attempt.kind || "output";
  let ruleId: string | null = null;
  let lineNumber: number | null = attempt.line ?? null;
  let snippet = clip(attempt.excerpt || "", 60);
  let nextToken = "";

  let codeTier1Ar = "";
  let codeTier2Ar = "";
  let codeTier1En = "";
  let codeTier2En = "";
  let semanticVisual: readonly [string, string] | null = null;
  let semanticSteps: readonly [string, string] | null = null;
  let semanticAnalogy: readonly [string, string] | null = null;

  // Detect "missing snippet to add" (e.g., Angular/TS step asking to add `export const ...` to an existing file)
  // so we never falsely blame Line 1 (`export interface Movie {`) as a typo!
  const targetTrimmed = targetCode.trim();
  const targetLines = targetTrimmed ? targetTrimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean) : [];
  const userNorm = userCode.replace(/\s+/g, " ");
  const isMissingAdditiveSnippet =
    targetLines.length > 0 &&
    targetLines.length <= 4 &&
    (attempt.kind === "snippet" || attempt.track === "angular") &&
    !beforeCode.trim() &&
    !userNorm.includes(targetLines[0].replace(/\s+/g, " "));

  if (isMissingAdditiveSnippet) {
    detected = true;
    diagKind = "snippet";
    lineNumber = 1;
    const headTokens = targetLines[0].split(/\s+/).slice(0, 3).join(" ");
    snippet = clip(targetLines[0], 56);
    nextToken = headTokens;
    const declMatch = targetLines[0].match(/(?:export\s+)?(?:const|let|interface|type|class|function)\s+([a-zA-Z_$][\w$]*)/);
    const symName = declMatch ? declMatch[1] : "";
    codeTier1Ar = symName
      ? `السطر المطلوب إضافته لتعريف «${symName}» غير موجود بعد في الملف — الكود الحالي سليم، أضف السطر الجديد في الموضع المطلوب.`
      : `المقطع المطلوب إضافته لم يُكتب بعد في الملف — أبقِ الكود الحالي كما هو وأضف السطر الجديد المطلوب.`;
    codeTier2Ar = symName
      ? `أضف سطرًا جديدًا يبدأ بـ «${clip(headTokens, 28)}» لتعريف «${symName}» بنفس الاسم والنوع والقيمة المطلوبة في نص الخطوة، ثم اضغط فحص.`
      : `أضف المقطع الجديد الذي يبدأ بـ «${clip(headTokens, 28)}» داخل الملف المستهدف دون تعديل الأسطر القائمة، ثم اضغط فحص.`;
    codeTier1En = symName
      ? `The new line declaring “${symName}” has not been added yet — your existing lines are fine; add the new declaration in the target file.`
      : `The required snippet has not been added yet — keep the existing code intact and insert the new statement.`;
    codeTier2En = symName
      ? `Add a new line starting with “${clip(headTokens, 28)}” to declare “${symName}” with the exact type and value requested, then re-check.`
      : `Insert the new snippet starting with “${clip(headTokens, 28)}” in the target file without altering existing declarations, then re-check.`;
  } else if (userCode) {
    try {
      const diff = targetCode || beforeCode
        ? analyzeLineDiff(userCode, beforeCode, targetCode)
        : null;
      const langDiag = diagnoseLanguageMistake(userCode, lang);
      const semanticDiag = !langDiag ? diagnoseSemanticLogic(attempt.track, userCode, targetCode) : null;

      if (langDiag) {
        detected = true;
        diagKind = langDiag.kind === "delimiter" ? "syntax" : langDiag.kind;
        lineNumber = langDiag.lineNumber || lineNumber;
        const lines = userCode.split(/\r?\n/);
        const offendingLine = lines[Math.max(0, (lineNumber || 1) - 1)] || userCode;
        snippet = clip(offendingLine, 60);
        codeTier1Ar = langDiag.tier1;
        codeTier2Ar = langDiag.tier2;
        const en = buildEnglishDiagnosis(lang, diagKind, lineNumber || 1, offendingLine, diff?.expectedLine || "", attempt.stepFrom, attempt.stepTo);
        codeTier1En = en.tier1;
        codeTier2En = en.tier2;
      } else if (semanticDiag) {
        detected = true;
        diagKind = "logic";
        ruleId = semanticDiag.ruleId;
        lineNumber = semanticDiag.lineNumber || lineNumber;
        snippet = semanticDiag.snippet || snippet;
        codeTier1Ar = semanticDiag.tier1[0];
        codeTier2Ar = semanticDiag.tier2[0];
        codeTier1En = semanticDiag.tier1[1];
        codeTier2En = semanticDiag.tier2[1];
        semanticVisual = semanticDiag.visual;
        semanticSteps = semanticDiag.steps;
        semanticAnalogy = semanticDiag.analogy;
      } else if (diff && (diff.isUnchangedFromBefore || (diff.expectedLine && diff.userLine !== diff.expectedLine))) {
        const evalT1 = evaluateCode({
          language: lang,
          userCode,
          beforeCode,
          targetCode,
          step: { from: attempt.stepFrom, to: attempt.stepTo, instruction: attempt.task },
          tier: 1
        });
        const evalT2 = evaluateCode({
          language: lang,
          userCode,
          beforeCode,
          targetCode,
          step: { from: attempt.stepFrom, to: attempt.stepTo, instruction: attempt.task },
          tier: 2
        });
        if (evalT1.detected) {
          detected = true;
          diagKind = evalT1.kind;
          lineNumber = evalT1.lineNumber || lineNumber;
          snippet = clip(evalT1.userSnippet || diff.userLine, 60);
          nextToken = evalT1.nextTokenPreview || evalT2.nextTokenPreview || "";
          codeTier1Ar = evalT1.message;
          codeTier2Ar = evalT2.message || evalT1.message;
          const en = buildEnglishDiagnosis(lang, evalT1.kind, lineNumber || 1, diff.userLine, diff.expectedLine, attempt.stepFrom, attempt.stepTo);
          codeTier1En = en.tier1;
          codeTier2En = en.tier2;
        }
      }
    } catch {
      // Fall back gracefully to verified validator evidence & grounded hints.
    }
  }

  // Anchor every hint on verified grader evidence so we never contradict the real validator.
  const baseAction = knowledge ? knowledge.action : fallback.primary;
  let tier1Ar: string;
  let tier1En: string;
  let tier2Ar: string;
  let tier2En: string;

  if (hasObserved && detected) {
    tier1Ar = observed![0].includes(codeTier1Ar) ? observed![0] : `${observed![0]} — ${codeTier1Ar}`;
    tier1En = observed![1].includes(codeTier1En) ? observed![1] : `${observed![1]} — ${codeTier1En}`;
    tier2Ar = codeTier2Ar && codeTier2Ar !== codeTier1Ar ? codeTier2Ar : `${observed![0]} ${baseAction[0]}`;
    tier2En = codeTier2En && codeTier2En !== codeTier1En ? codeTier2En : `${observed![1]} ${baseAction[1]}`;
  } else if (hasObserved) {
    tier1Ar = observed![0];
    tier1En = observed![1];
    tier2Ar = `${observed![0]} ${baseAction[0]}`;
    tier2En = `${observed![1]} ${baseAction[1]}`;
  } else if (detected) {
    tier1Ar = codeTier1Ar;
    tier1En = codeTier1En;
    tier2Ar = codeTier2Ar || baseAction[0];
    tier2En = codeTier2En || baseAction[1];
  } else {
    tier1Ar = baseAction[0];
    tier1En = baseAction[1];
    tier2Ar = fallback.secondary[0];
    tier2En = fallback.secondary[1];
  }

  const styles = buildStyleExplanations(
    attempt,
    lineNumber,
    snippet,
    nextToken,
    semanticVisual ?? (knowledge ? knowledge.visual : null),
    semanticSteps ?? fallback.trace
  );
  if (semanticSteps) {
    styles.steps = semanticSteps;
  }

  return {
    detected: detected || hasObserved,
    kind: diagKind,
    ruleId,
    lineNumber,
    snippet,
    skill,
    tier1: [tier1Ar, tier1En],
    tier2: [tier2Ar, tier2En],
    styles,
    visualDiagram: semanticVisual ?? (knowledge ? knowledge.visual : null),
    analogy: semanticAnalogy
  };
}
