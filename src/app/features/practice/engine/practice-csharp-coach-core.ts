// @ts-nocheck — C# coaching rules migrated verbatim from root.
// Pure ES module for C# practice error pinpointing, local-model option building,
// dual-stage hints, and narration safety checks. No top-level DOM access.

const csharpSymbols = [
  "Console", "WriteLine", "Write", "ReadLine", "Parse", "TryParse",
  "Length", "Count", "Trim", "ToLowerInvariant", "ToUpperInvariant", "ToLower", "ToUpper",
  "Contains", "Add", "Remove", "RemoveAt", "Dequeue", "Enqueue", "Pop", "Push",
  "TryGetValue", "GetValueOrDefault", "ContainsKey", "Split", "Join", "StringSplitOptions",
  "Where", "Select", "OrderBy", "OrderByDescending", "Distinct", "Take", "Skip",
  "Any", "All", "FirstOrDefault", "GroupBy", "ToArray", "ToList",
  "Math", "Abs", "Min", "Max", "String", "Dictionary", "List", "HashSet", "Queue", "Stack",
  "int", "string", "bool", "double", "var", "true", "false", "null", "return"
];

const clip = (value, max = 80) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
};

const safeSnippet = (value, example, max = 72) => {
  const snippet = clip(value, max);
  if (!snippet) return "";
  const ex = normalizeExample(example);
  if (ex && snippet === ex) return snippet.slice(0, Math.min(24, snippet.length)) + "…";
  return snippet;
};

function normalizeExample(example) {
  if (Array.isArray(example)) return String(example[1] || example[0] || "").trim();
  return String(example || "").trim();
}

function containsSolutionLeak(text, example) {
  const ex = normalizeExample(example);
  if (!ex || ex.length < 6) return false;
  const norm = value => String(value || "").replace(/\s+/g, " ").trim();
  const normCand = norm(text);
  const normEx = norm(ex);
  if (normCand.includes(normEx)) return true;
  const noSemi = normEx.replace(/;\s*$/, "").trim();
  if (noSemi.length >= 10 && normCand.includes(noSemi)) return true;
  const compact = value => String(value || "").replace(/\s+/g, "");
  const compactEx = compact(ex);
  if (compactEx.length >= 10 && compact(text).includes(compactEx)) return true;
  return false;
}

function editDistance(a, b) {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left === right) return a === b ? 0 : 0.5;
  const rows = left.length + 1;
  const cols = right.length + 1;
  const dp = Array.from({ length: rows }, (_, i) => {
    const row = new Array(cols).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j < cols; j++) dp[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[rows - 1][cols - 1];
}

function expandTemplate(template, snippets = {}) {
  return String(template || "").replace(/\{\{([a-z0-9-]+)\}\}/g, (_, key) => snippets[key] ?? "");
}

function extractTemplateIdentifiers(template, snippets = {}) {
  const parts = String(template || "").split("{{edit}}");
  const beforeEdit = expandTemplate(parts[0] || "", snippets);
  const afterEdit = expandTemplate(parts[1] || "", snippets);
  const context = expandTemplate(template, { ...snippets, edit: "" });
  const declared = new Set();
  const ids = new Set();
  const declPatterns = [
    /\b(?:int|string|bool|double|float|decimal|char|var|long)(?:\?|(?:\[\s*,*\s*\])+\??)?\s+([A-Za-z_]\w*)/g,
    /\b(?:List|Dictionary|HashSet|Queue|Stack|IEnumerable|IReadOnlyList|IReadOnlyCollection)\s*<[^<>]+>\??\s+([A-Za-z_]\w*)/g,
    /\b(?:class|record|struct|interface|enum)\s+([A-Za-z_]\w*)/g,
    /\bforeach\s*\(\s*[\w<>?\[\]]+\s+([A-Za-z_]\w*)\s+in\b/g,
    /\b(?:public|private|static|abstract|override)\s+[\w<>?\[\](),\s]+\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/g
  ];
  const collectDecls = (source, target) => {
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
  const expected = new Set();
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

function findClosestSymbol(target, candidates) {
  if (!target) return null;
  let best = null;
  let bestDist = Infinity;
  for (const cand of candidates) {
    if (!cand || cand === target) continue;
    const dist = editDistance(target, cand);
    const limit = target.length <= 4 ? 1.5 : 2.5;
    if (dist <= limit && dist < bestDist) {
      best = cand;
      bestDist = dist;
    }
  }
  return best;
}

function findLineAndColumn(lines, pattern, fallbackLine = 1) {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (typeof pattern === "string") {
      const col = line.indexOf(pattern);
      if (col >= 0) return { line: i + 1, column: col + 1 };
    } else if (pattern instanceof RegExp) {
      const m = pattern.exec(line);
      if (m) return { line: i + 1, column: m.index + 1, match: m };
    }
  }
  const nonEmpty = lines.findIndex(l => l.trim().length > 0);
  return { line: nonEmpty >= 0 ? nonEmpty + 1 : fallbackLine, column: 1 };
}

function lastNonEmptyLine(lines) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].trim().length > 0) return i + 1;
  }
  return 1;
}

function extractDeclaredNames(code) {
  const names = [];
  for (const m of String(code || "").matchAll(/\b(?:int|string\??|bool|double|var|float|decimal)\s+([A-Za-z_]\w*)\s*(?:=|;|,)/g)) {
    names.push(m[1]);
  }
  return names;
}

function parseDiagnosticFallback(diagnosticText) {
  const text = String(diagnosticText || "").trim();
  if (!text) return [];
  const items = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const m = /(CS\d{4})\s*·\s*Line\s*(\d+)(?::(\d+))?\s*·\s*(.+)$/i.exec(rawLine)
      || /error\s+(CS\d{4})\s*:\s*(.+)$/i.exec(rawLine)
      || /(CS\d{4})\s*:\s*(.+)$/i.exec(rawLine);
    if (m) {
      if (m.length >= 5) {
        items.push({ id: m[1], learnerLine: Number(m[2]), learnerColumn: Number(m[3] || 1), message: m[4].trim() });
      } else {
        items.push({ id: m[1], learnerLine: 1, learnerColumn: 1, message: m[2].trim() });
      }
    }
  }
  return items;
}

function makePinpointLabel(line, snippet) {
  const clean = clip(snippet, 64);
  if (!clean) return [`السطر ${line}`, `Line ${line}`];
  return [`السطر ${line} · «${clean}»`, `Line ${line} · «${clean}»`];
}

function buildOptions(cause, trace, fixDirection) {
  return [
    { angle: "cause", ar: cause[0], en: cause[1], modelLabel: "Explain the root cause in the learner's code" },
    { angle: "trace", ar: trace[0], en: trace[1], modelLabel: "Trace what the learner's code actually does" },
    { angle: "fix-direction", ar: fixDirection[0], en: fixDirection[1], modelLabel: "Point out what to inspect or adjust without giving the full solution" }
  ];
}

function diagnoseCompilerOrRuntime({ step, userCode, snippets, attempt }) {
  const lines = String(userCode || "").split(/\r?\n/);
  const excType = String(attempt?.exceptionType || "");
  const diagText = String(attempt?.diagnostic || "");
  const errEn = String(attempt?.error?.[1] || "");
  const combinedText = `${excType}\n${diagText}\n${errEn}`;
  const { templateVars } = extractTemplateIdentifiers(step?.template, snippets);
  const symbolPool = [...new Set([...templateVars, ...csharpSymbols])];

  // 1. Execution time limit
  if (/time limit|did not respond in time|مهلة/i.test(combinedText)) {
    const loopPos = findLineAndColumn(lines, /\b(while|for|foreach|do)\b/);
    const hasLoop = /\b(while|for|foreach|do)\b/.test(userCode);
    const learnerLine = hasLoop ? loopPos.line : 1;
    const snippet = lines[learnerLine - 1] || "";
    const summary = hasLoop ? [
      `البرنامج تجاوز مهلة التنفيذ عند الحلقة في السطر ${learnerLine}. تأكد أن شرط التوقف بيتحقق والعداد بيتحدّث في كل دورة.`,
      `Execution exceeded the time limit at the loop on line ${learnerLine}. Check that the loop condition eventually becomes false and the counter updates.`
    ] : [
      "التشغيل أخد وقت أطول من المهلة المحددة قبل إكمال التنفيذ. راجع الكود وجرّب التشغيل تاني.",
      "Execution exceeded the time limit before finishing. Review your code and retry."
    ];
    const options = hasLoop ? buildOptions(
      summary,
      [`الحلقة في السطر ${learnerLine} فضلت شغالة لأن شرط التوقف ما اتغيّرش أو ما تحققش.`, `The loop on line ${learnerLine} kept running because its exit condition never became false.`],
      [`راجع شرط الحلقة وتحديث المتغيّر داخلها في السطر ${learnerLine}.`, `Check the loop condition and state update around line ${learnerLine}.`]
    ) : buildOptions(
      summary,
      ["الكود مفيهوش حلقة تكرار، فالتوقف سببه انتهاء مهلة التشغيل في البيئة.", "Your code has no loop, so the stop came from a runtime time limit rather than an infinite loop."],
      ["احتفظ بفكرتك كما هي وجرّب إعادة التشغيل.", "Keep your logic if it matches the task and run the step again."]
    );
    return {
      kind: "limit",
      learnerLine,
      learnerColumn: hasLoop ? loopPos.column : 1,
      offendingSnippet: clip(snippet, 72),
      compilerId: null,
      pinpointLabel: makePinpointLabel(learnerLine, snippet),
      summary,
      anchors: hasLoop ? ["مهلة", "حلقة", "شرط", "time limit", "loop", "condition"] : ["مهلة", "تشغيل", "time limit", "retry"],
      options,
      evidence: { kind: "limit", compilerId: null, line: learnerLine, column: hasLoop ? loopPos.column : 1, snippet: clip(snippet, 120) }
    };
  }

  // 2. Roslyn compiler diagnostics
  const mapped = Array.isArray(attempt?.diagnostics) && attempt.diagnostics.length
    ? attempt.diagnostics
    : parseDiagnosticFallback(diagText);
  const first = mapped[0];

  if (first?.id && /^CS\d{4}$/.test(first.id)) {
    const id = first.id;
    let learnerLine = Math.min(Math.max(1, Number(first.learnerLine || first.line || 1)), Math.max(1, lines.length));
    let learnerColumn = Math.max(1, Number(first.learnerColumn || first.column || 1));
    const msg = String(first.message || diagText);
    let snippet = lines[learnerLine - 1] || "";

    if (id === "CS1002" || (id === "CS1003" && snippet.trim() && !/[;{}:,]$/.test(snippet.trim()))) {
      const summary = [
        `ناقص فاصلة منقوطة «;» في نهاية السطر ${learnerLine}.`,
        `Missing semicolon «;» at the end of line ${learnerLine}.`
      ];
      return {
        kind: "delimiter",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["فاصلة منقوطة", "نهاية", "السطر", "semicolon", "line", String(learnerLine)],
        options: buildOptions(
          summary,
          [`في C# كل جملة أمر لازم تنتهي بـ ;، والمترجم وقف عند السطر ${learnerLine} لأنه ملقهاش.`, `In C#, every statement ends with ;, and the compiler stopped at line ${learnerLine} waiting for it.`],
          [`أضف «;» في آخر السطر ${learnerLine} ثم شغّل تاني.`, `Add «;» at the end of line ${learnerLine} and run again.`]
        ),
        evidence: { kind: "delimiter", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS1513" || id === "CS1514") {
      const missingChar = id === "CS1513" ? "}" : "{";
      const summary = [
        `ناقص قوس معقوف «${missingChar}» عند الكتلة في السطر ${learnerLine}.`,
        `Missing brace «${missingChar}» for the block around line ${learnerLine}.`
      ];
      return {
        kind: "delimiter",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["قوس", "معقوف", "السطر", "brace", "block", String(learnerLine)],
        options: buildOptions(
          summary,
          [`عدد أقواس الفتح { مش مطابق لعدد أقواس الإغلاق } حول السطر ${learnerLine}.`, `The opening { and closing } braces do not balance around line ${learnerLine}.`],
          [`راجع الأقواس المعقوفة وأكمل «${missingChar}» في مكانه الصحيح.`, `Match each { with a } and place «${missingChar}» at the block boundary.`]
        ),
        evidence: { kind: "delimiter", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS1022" || id === "CS8803") {
      const bracePos = findLineAndColumn(lines, /\}/);
      if (lines.some(l => l.includes("}"))) {
        const lastBraceIdx = lines.findLastIndex(l => l.includes("}"));
        learnerLine = lastBraceIdx + 1;
        learnerColumn = lines[lastBraceIdx].lastIndexOf("}") + 1;
        snippet = lines[learnerLine - 1] || "";
      } else {
        learnerLine = bracePos.line;
      }
      const extraBrace = (userCode.match(/\}/g) || []).length > (userCode.match(/\{/g) || []).length;
      const summary = extraBrace ? [
        `في السطر ${learnerLine} فيه قوس إغلاق «}» زيادة قفل الكود المحيط بدري.`,
        `Line ${learnerLine} has an extra closing brace «}» that closed the enclosing block early.`
      ] : [
        `ترتيب الجمل أو الأقواس في السطر ${learnerLine} كسر بنية الدالة أو الكلاس المحيط.`,
        `Statement or brace placement on line ${learnerLine} broke the enclosing method or class structure.`
      ];
      return {
        kind: "delimiter",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["قوس", "زيادة", "السطر", "brace", "block", String(learnerLine)],
        options: buildOptions(
          summary,
          [`القوس «}» في السطر ${learnerLine} أنهى الدالة أو الكلاس قبل الكود اللي بعده.`, `The «}» on line ${learnerLine} closed the method or class before subsequent code.`],
          [`احذف القوس الزيادة في السطر ${learnerLine} أو تأكد إن كل { قدامه } واحد بس.`, `Remove the extra «}» on line ${learnerLine} or verify each { has one matching }.`]
        ),
        evidence: { kind: "delimiter", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS1026") {
      const parenPos = findLineAndColumn(lines, /\([^)]*$/);
      if (lines[learnerLine - 1] && !lines[learnerLine - 1].includes("(")) {
        learnerLine = parenPos.line;
        learnerColumn = lines[learnerLine - 1].length + 1;
        snippet = lines[learnerLine - 1] || "";
      }
      const summary = [
        `ناقص قوس إغلاق «)» في السطر ${learnerLine}.`,
        `Missing closing parenthesis «)» on line ${learnerLine}.`
      ];
      return {
        kind: "delimiter",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["قوس", "السطر", "parenthesis", "line", String(learnerLine)],
        options: buildOptions(
          summary,
          [`فتحت «(» في السطر ${learnerLine} من غير ما تقفله بـ «)» قبل نهاية الجملة.`, `An opening «(» on line ${learnerLine} was not closed with «)» before the end of the expression.`],
          [`اقفل الأقواس المفتوحة بـ «)» في السطر ${learnerLine}.`, `Close every open «(» with a matching «)» on line ${learnerLine}.`]
        ),
        evidence: { kind: "delimiter", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS1010" || id === "CS1012") {
      const quotePos = findLineAndColumn(lines, /["']/);
      if (!/["']/.test(snippet)) {
        learnerLine = quotePos.line;
        learnerColumn = quotePos.column;
        snippet = lines[learnerLine - 1] || "";
      }
      const isCharLiteral = id === "CS1012";
      const summary = isCharLiteral ? [
        `النصوص في C# بتتكتب بين علامتي تنصيص مزدوجتين "..." مش '...' في السطر ${learnerLine}.`,
        `Strings in C# must use double quotes "..." rather than single quotes '...' on line ${learnerLine}.`
      ] : [
        `علامة التنصيص مفتوحة ومش مقفولة في السطر ${learnerLine}.`,
        `Unclosed string quote on line ${learnerLine}.`
      ];
      return {
        kind: "delimiter",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["تنصيص", "نص", "السطر", "quote", "string", String(learnerLine)],
        options: buildOptions(
          summary,
          [isCharLiteral ? `علامة '...' للحرف الواحد بس، لكن النص الكامل محتاج "...".` : `النص في السطر ${learnerLine} بدأ بعلامة تنصيص وما اتقفلش قبل نهاية السطر.`,
            isCharLiteral ? `Single quotes '...' are only for one char; text strings require "...".` : `The string on line ${learnerLine} opened a quote that was never closed.`],
          [`تأكد إن كل نص في السطر ${learnerLine} محاط بعلامتي "..." كاملتين.`, `Wrap text in matching double quotes "..." on line ${learnerLine}.`]
        ),
        evidence: { kind: "delimiter", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS0103") {
      const missingName = /'([^']+)'/.exec(msg)?.[1] || "";
      const declaredInCode = extractDeclaredNames(userCode);
      const fromAfterTemplate = first.fromTemplateContext || (Number(first.templateLine) > Number(attempt?.editEndLine || 9999));
      const suggestion = fromAfterTemplate
        ? findClosestSymbol(missingName, declaredInCode)
        : findClosestSymbol(missingName, [...symbolPool, ...declaredInCode]);

      let summary;
      let fix;
      if (fromAfterTemplate && missingName) {
        const typo = suggestion || declaredInCode[0];
        if (typo && typo !== missingName) {
          summary = [
            `الكود بعد خطوتك منتظر المتغيّر «${missingName}»، لكن في السطر ${learnerLine} كتبت «${typo}».`,
            `The surrounding code expects «${missingName}», but line ${learnerLine} uses «${typo}» instead.`
          ];
          fix = [`غيّر الاسم «${typo}» في السطر ${learnerLine} إلى «${missingName}».`, `Rename «${typo}» on line ${learnerLine} to «${missingName}».`];
        } else {
          summary = [
            `الكود بعد خطوتك بيستخدم «${missingName}»، ومش متعرّف في السطر ${learnerLine}.`,
            `The surrounding code references «${missingName}», which is not declared on line ${learnerLine}.`
          ];
          fix = [`عرّف «${missingName}» أو اسند له القيمة المطلوبة في السطر ${learnerLine}.`, `Declare «${missingName}» and assign its value on line ${learnerLine}.`];
        }
      } else {
        const caseOnly = suggestion && suggestion.toLowerCase() === missingName.toLowerCase();
        summary = suggestion ? [
          caseOnly
            ? `في السطر ${learnerLine}: الاسم «${missingName}» حروفه مختلفة عن «${suggestion}» (C# حسّاسة لحالة الحروف).`
            : `في السطر ${learnerLine}: الاسم «${missingName}» مش متعرّف. هل قصدت «${suggestion}»؟`,
          caseOnly
            ? `On line ${learnerLine}: «${missingName}» has the wrong letter casing for «${suggestion}» (C# is case-sensitive).`
            : `On line ${learnerLine}: «${missingName}» is not declared. Did you mean «${suggestion}»?`
        ] : [
          `في السطر ${learnerLine}: الاسم «${missingName || clip(snippet, 24)}» غير معروف في الكود الحالي.`,
          `On line ${learnerLine}: the name «${missingName || clip(snippet, 24)}» does not exist in this context.`
        ];
        fix = suggestion
          ? [`استبدل «${missingName}» بالاسم «${suggestion}» في السطر ${learnerLine}.`, `Replace «${missingName}» with «${suggestion}» on line ${learnerLine}.`]
          : [`قارن الاسم في السطر ${learnerLine} بالمتغيّرات المعرّفة في الكود المحيط.`, `Check the spelling of «${missingName}» against names in the surrounding code.`];
      }

      const anchors = [missingName, suggestion, "الاسم", "متغيّر", "المتغير", "name", "case", "variable"].filter(Boolean);
      return {
        kind: "name",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors,
        options: buildOptions(
          summary,
          [`المترجم دوّر على «${missingName || "الاسم"}» في النطاق الحالي وملقاهوش مطابقًا في الهجاء أو حالة الحروف.`, `The compiler searched the current scope for «${missingName || "that name"}» and found no exact spelling/case match.`],
          fix
        ),
        evidence: { kind: "name", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120), symbol: missingName, suggestion }
      };
    }

    if (id === "CS0117") {
      const m = /'([^']+)'\s+does not contain a definition for\s+'([^']+)'/i.exec(msg);
      const typeName = m?.[1] || "";
      const memberName = m?.[2] || "";
      const suggestion = findClosestSymbol(memberName, csharpSymbols);
      const caseOnly = suggestion && suggestion.toLowerCase() === memberName.toLowerCase();
      const summary = suggestion ? [
        caseOnly
          ? `في السطر ${learnerLine}: «${memberName}» على «${typeName}» حروفها الكبيرة/الصغيرة غلط — الصحيح «${suggestion}».`
          : `في السطر ${learnerLine}: «${typeName}» مفيهوش عضو باسم «${memberName}». هل قصدت «${suggestion}»؟`,
        caseOnly
          ? `On line ${learnerLine}: «${memberName}» on «${typeName}» has wrong casing — use «${suggestion}».`
          : `On line ${learnerLine}: «${typeName}» has no member «${memberName}». Did you mean «${suggestion}»?`
      ] : [
        `في السطر ${learnerLine}: «${typeName}» لا يحتوي على «${memberName}».`,
        `On line ${learnerLine}: «${typeName}» does not have a member named «${memberName}».`
      ];
      return {
        kind: "name",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: [memberName, suggestion, typeName, "حروف", "اسم", "member", "casing"].filter(Boolean),
        options: buildOptions(
          summary,
          [`الأمر أو الخاصية بعد النقطة في السطر ${learnerLine} لازم يطابق اسمها في C# وحالة حروفها.`, `Members after «.» on line ${learnerLine} must match the exact C# name and PascalCase.`],
          suggestion
            ? [`صحّح «${memberName}» إلى «${suggestion}» في السطر ${learnerLine}.`, `Change «${memberName}» to «${suggestion}» on line ${learnerLine}.`]
            : [`راجع اسم الدالة أو الخاصية بعد النقطة في السطر ${learnerLine}.`, `Verify the method or property name after the dot on line ${learnerLine}.`]
        ),
        evidence: { kind: "name", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120), symbol: memberName, suggestion }
      };
    }

    if (id === "CS0029" || id === "CS1503" || id === "CS0266" || id === "CS0019") {
      const types = [...msg.matchAll(/'([^']+)'/g)].map(x => x[1]);
      let summary;
      let fix;
      if (id === "CS0029") {
        summary = [
          `تعارض نوع في السطر ${learnerLine}: بتحاول تحط قيمة من نوع «${types[0] || "غير متوافق"}» مكان نوع «${types[1] || "مطلوب"}».`,
          `Type mismatch on line ${learnerLine}: cannot convert «${types[0] || "this value"}» to «${types[1] || "the expected type"}».`
        ];
        fix = [`عدّل نوع المتغيّر أو حوّل القيمة إلى «${types[1] || "النوع المطلوب"}» في السطر ${learnerLine}.`, `Change the variable type or convert the expression to «${types[1] || "the target type"}» on line ${learnerLine}.`];
      } else if (id === "CS1503") {
        summary = [
          `معامل الدالة في السطر ${learnerLine} نوعه «${types[0] || "مختلف"}» بدل «${types[1] || "المطلوب"}».`,
          `Argument type mismatch on line ${learnerLine}: passed «${types[0] || "this value"}» where «${types[1] || "the parameter type"}» is expected.`
        ];
        fix = [`مرّر قيمة من نوع «${types[1] || "المطلوب"}» للدالة في السطر ${learnerLine}.`, `Pass a «${types[1] || "matching"}» value to the method on line ${learnerLine}.`];
      } else if (id === "CS0266") {
        summary = [
          `في السطر ${learnerLine}: التحويل من «${types[0] || "النوع"}» إلى «${types[1] || "النوع الهدف"}» يحتاج تحويل صريح (cast).`,
          `On line ${learnerLine}: converting «${types[0] || "source"}» to «${types[1] || "target"}» requires an explicit cast.`
        ];
        fix = [`استخدم تحويلًا صريحًا أو غيّر نوع المتغيّر إلى «${types[0] || "النوع المناسب"}» في السطر ${learnerLine}.`, `Use an explicit cast or adjust the variable type on line ${learnerLine}.`];
      } else {
        summary = [
          `في السطر ${learnerLine}: المعامل «${types[0] || ""}» مش بيشتغل بين النوعين «${types[1] || ""}» و«${types[2] || ""}».`,
          `On line ${learnerLine}: operator «${types[0] || ""}» cannot be applied to «${types[1] || ""}» and «${types[2] || ""}».`
        ];
        fix = [`تأكد إن طرفي العملية في السطر ${learnerLine} من نوعين متوافقين (مثل رقم مع رقم أو نص مع نص).`, `Ensure both operands on line ${learnerLine} have compatible types.`];
      }
      return {
        kind: "type",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: [...types, "نوع", "تحويل", "السطر", "type", "convert"].filter(Boolean),
        options: buildOptions(
          summary,
          [`C# بتفحص الأنواع قبل التشغيل؛ القيمة الموجودة في السطر ${learnerLine} نوعها غير مطابق للمطلوب.`, `C# checks types before running; the expression on line ${learnerLine} has a different type from what is expected.`],
          fix
        ),
        evidence: { kind: "type", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120), types }
      };
    }

    if (id === "CS0161") {
      const summary = [
        `الدالة مش بترجّع قيمة في كل المسارات (تحقق من السطر ${learnerLine} وما بعده).`,
        `Not all code paths return a value (check around line ${learnerLine}).`
      ];
      return {
        kind: "syntax",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["return", "إرجاع", "مسار", "دالة", "value"],
        options: buildOptions(
          summary,
          ["لو الشرط ما اتحققش، الدالة بتوصل لآخرها من غير ما تلاقي أمر return.", "When a conditional branch is skipped, execution reaches the end of the method without a return."],
          ["تأكد إن كل فرع أو نهاية الدالة فيها return لقيمة من النوع المطلوب.", "Add a return statement for every branch or at the end of the method."]
        ),
        evidence: { kind: "syntax", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS0165") {
      const varName = /'([^']+)'/.exec(msg)?.[1] || "";
      const summary = [
        `في السطر ${learnerLine}: المتغيّر «${varName}» استُخدم قبل ما يتأكد المترجم إن له قيمة أولية.`,
        `On line ${learnerLine}: local variable «${varName}» might be used before it is assigned a value.`
      ];
      return {
        kind: "name",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: [varName, "قيمة", "تعريف", "unassigned", "variable"].filter(Boolean),
        options: buildOptions(
          summary,
          [`لو فرع من الشروط ما نفّذش إسناد لـ «${varName}»، قيمته بتكون غير محددة عند القراءة في السطر ${learnerLine}.`, `If a conditional path skips assigning «${varName}», it remains unassigned when read on line ${learnerLine}.`],
          [`ادّي «${varName}» قيمة ابتدائية وقت التعريف أو اسند له قيمة في كل فروع الشرط.`, `Initialize «${varName}» when declaring it or assign it in every branch.`]
        ),
        evidence: { kind: "name", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120), symbol: varName }
      };
    }

    if (id === "CS0128" || id === "CS0136") {
      const varName = /'([^']+)'/.exec(msg)?.[1] || "";
      const summary = [
        `في السطر ${learnerLine}: المتغيّر «${varName}» متعرّف بالفعل قبل كده في نفس النطاق أو الكود المحيط.`,
        `On line ${learnerLine}: variable «${varName}» is already declared in this scope or surrounding code.`
      ];
      return {
        kind: "name",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: [varName, "متعرّف", "تكرار", "declared", "scope"].filter(Boolean),
        options: buildOptions(
          summary,
          [`إعادة كتابة نوع المتغيّر قدام «${varName}» في السطر ${learnerLine} بتحاول تنشئه تاني بنفس الاسم.`, `Putting a type before «${varName}» on line ${learnerLine} tries to redeclare an existing variable.`],
          [`لو قصدك تعدّل قيمته بس، اكتب «${varName} = ...» من غير النوع، أو اختار اسم متغيّر جديد.`, `To update it, omit the type and write «${varName} = ...», or pick a distinct variable name.`]
        ),
        evidence: { kind: "name", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120), symbol: varName }
      };
    }

    if (id === "CS0201") {
      const summary = [
        `في السطر ${learnerLine}: التعبير مكتوب لوحده من غير إسناد لمتغيّر ولا طباعة ولا return.`,
        `On line ${learnerLine}: the expression stands alone without assigning to a variable, printing, or returning.`
      ];
      return {
        kind: "syntax",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["تعبير", "متغيّر", "طباعة", "statement", "expression"],
        options: buildOptions(
          summary,
          [`حساب القيمة في السطر ${learnerLine} لوحده ما بيحفظهاش ولا بيعرضها، فـ C# بترفضه كجملة مستقلة.`, `Computing a value on line ${learnerLine} without storing, printing, or returning it is not a valid C# statement.`],
          [`خزّن الناتج في المتغيّر المطلوب أو اطبعه بـ Console.WriteLine أو رجّعه بـ return في السطر ${learnerLine}.`, `Assign the expression to the target variable, pass it to Console.WriteLine, or return it on line ${learnerLine}.`]
        ),
        evidence: { kind: "syntax", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS1501") {
      const summary = [
        `في السطر ${learnerLine}: عدد المعاملات الممرّرة للدالة مش مطابق لتعريفها.`,
        `On line ${learnerLine}: wrong number of arguments passed to the method.`
      ];
      return {
        kind: "syntax",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: ["معاملات", "دالة", "السطر", "arguments", "method"],
        options: buildOptions(
          summary,
          [`استدعاء الدالة في السطر ${learnerLine} فيه معاملات زيادة أو ناقصة عن اللي الدالة مستنياه.`, `The method call on line ${learnerLine} supplies too many or too few arguments.`],
          [`راجع عدد المعاملات بين القوسين في السطر ${learnerLine}.`, `Check the argument count inside parentheses on line ${learnerLine}.`]
        ),
        evidence: { kind: "syntax", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
      };
    }

    if (id === "CS0246") {
      const typeName = /'([^']+)'/.exec(msg)?.[1] || "";
      const summary = [
        `في السطر ${learnerLine}: النوع «${typeName}» غير معروف. راجع هجاء النوع وحالة حروفه.`,
        `On line ${learnerLine}: type «${typeName}» could not be found. Check its spelling and casing.`
      ];
      return {
        kind: "name",
        learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
        pinpointLabel: makePinpointLabel(learnerLine, snippet),
        summary,
        anchors: [typeName, "نوع", "السطر", "type", "spelling"].filter(Boolean),
        options: buildOptions(
          summary,
          [`المترجم مش لاقي نوع باسم «${typeName}» في السطر ${learnerLine}.`, `The compiler could not resolve type «${typeName}» on line ${learnerLine}.`],
          [`تأكد من اسم النوع الصحيح (مثل int أو string أو List<...>) في السطر ${learnerLine}.`, `Verify the exact C# type name (such as int, string, or List<...>) on line ${learnerLine}.`]
        ),
        evidence: { kind: "name", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120), symbol: typeName }
      };
    }

    // CS1001, CS1525, or other CSxxxx
    const hasArabicPunct = /[؛،؟]/.test(snippet);
    const summary = hasArabicPunct ? [
      `في السطر ${learnerLine}: فيه علامة ترقيم عربية («؛» أو «،») جوّه كود C# — استبدلها بالعلامة الإنجليزية («;» أو «,»).`,
      `On line ${learnerLine}: Arabic punctuation was used inside C# code — replace it with ASCII «;» or «,».`
    ] : id === "CS1001" ? [
      `في السطر ${learnerLine}: ناقص اسم أو معرّف صالح بعد الرمز أو النقطة.`,
      `On line ${learnerLine}: expected a valid identifier after the dot or keyword.`
    ] : id === "CS1525" ? [
      `في السطر ${learnerLine}: صياغة التعبير غير مكتملة أو فيها رمز في غير مكانه.`,
      `On line ${learnerLine}: invalid expression syntax or misplaced symbol.`
    ] : [
      `خطأ مترجم (${id}) في السطر ${learnerLine}: ${clip(msg, 120)}`,
      `Compiler error (${id}) on line ${learnerLine}: ${clip(msg, 120)}`
    ];
    return {
      kind: "syntax",
      learnerLine, learnerColumn, offendingSnippet: clip(snippet, 72), compilerId: id,
      pinpointLabel: makePinpointLabel(learnerLine, snippet),
      summary,
      anchors: [id, "السطر", "صياغة", "syntax", "line", String(learnerLine)],
      options: buildOptions(
        summary,
        [`المترجم توقّف عند السطر ${learnerLine} بسبب صياغة غير متوافقة مع قواعد C#.`, `The compiler stopped at line ${learnerLine} because the syntax could not be parsed.`],
        [`راجع الرموز والأقواس وعلامات الترقيم في السطر ${learnerLine}.`, `Check the operators, punctuation, and symbols on line ${learnerLine}.`]
      ),
      evidence: { kind: "syntax", compilerId: id, line: learnerLine, column: learnerColumn, snippet: clip(snippet, 120) }
    };
  }

  // 3. Runtime exceptions
  const runtimeMatchers = [
    { re: /FormatException/i, pattern: /\b(?:Parse|Convert)\b/, ar: "فشل تحويل النص لرقم (FormatException): المدخل مش بصيغة رقم صالحة أو فيه فراغات/حروف.", en: "FormatException while parsing text as a number: the input was not a valid number." },
    { re: /DivideByZeroException/i, pattern: /\/|%/, ar: "قسمة على صفر (DivideByZeroException): المقام وصل لصفر أثناء التنفيذ.", en: "DivideByZeroException: the divisor evaluated to zero at runtime." },
    { re: /(?:IndexOutOfRangeException|ArgumentOutOfRangeException)/i, pattern: /\[|\bRemoveAt\b/, ar: "فهرس خارج الحدود (IndexOutOfRange): بتحاول تقرأ خانة أكبر من أو تساوي طول المجموعة أو سالبة.", en: "Index out of range: accessed a position outside 0..Length-1." },
    { re: /NullReferenceException/i, pattern: /\./, ar: "مرجع فارغ (NullReferenceException): بتحاول تستخدم خاصية أو دالة على قيمة null.", en: "NullReferenceException: tried to access a member on a null value." },
    { re: /KeyNotFoundException/i, pattern: /\[/, ar: "المفتاح مش موجود في القاموس (KeyNotFoundException): استخدم TryGetValue بدل الفهرسة المباشرة.", en: "KeyNotFoundException: the key was missing from the dictionary; use TryGetValue instead." },
    { re: /InvalidOperationException/i, pattern: /\b(?:Dequeue|Pop|First|Single|Max|Min)\b/, ar: "عملية غير صالحة وقت التشغيل (InvalidOperationException): مثل السحب من مجموعة فاضية.", en: "InvalidOperationException at runtime, such as reading from an empty collection." }
  ];
  for (const rt of runtimeMatchers) {
    if (rt.re.test(combinedText)) {
      const pos = findLineAndColumn(lines, rt.pattern);
      const snippet = lines[pos.line - 1] || "";
      const summary = [
        `في السطر ${pos.line}: ${rt.ar}`,
        `On line ${pos.line}: ${rt.en}`
      ];
      return {
        kind: "runtime",
        learnerLine: pos.line, learnerColumn: pos.column, offendingSnippet: clip(snippet, 72), compilerId: null,
        pinpointLabel: makePinpointLabel(pos.line, snippet),
        summary,
        anchors: ["السطر", "تشغيل", "Exception", "line", String(pos.line)],
        options: buildOptions(
          summary,
          [`الكود اترجم لكن أثناء التشغيل بمدخل الاختبار حصل الاستثناء في السطر ${pos.line}.`, `The code compiled, but threw a runtime exception on line ${pos.line} for this test case.`],
          [`راجع التعبير في السطر ${pos.line} وتأكد من حماية الحالات الحدية أو الفارغة.`, `Inspect line ${pos.line} and guard against boundary, missing, or empty inputs.`]
        ),
        evidence: { kind: "runtime", compilerId: null, line: pos.line, column: pos.column, snippet: clip(snippet, 120) }
      };
    }
  }

  // Generic compiler/runtime fallback when diagnostic text exists
  if (diagText) {
    const pos = { line: 1, column: 1 };
    const snippet = lines[0] || "";
    const summary = [
      `تعذّر إكمال التشغيل في السطر ${pos.line}: ${clip(diagText, 120)}`,
      `Could not finish running on line ${pos.line}: ${clip(diagText, 120)}`
    ];
    return {
      kind: "runtime",
      learnerLine: pos.line, learnerColumn: pos.column, offendingSnippet: clip(snippet, 72), compilerId: null,
      pinpointLabel: makePinpointLabel(pos.line, snippet),
      summary,
      anchors: ["تشغيل", "السطر", "line", "error"],
      options: buildOptions(
        summary,
        [`المشغّل توقّف عند تنفيذ السطر ${pos.line} وأبلغ عن المشكلة الظاهرة في التفاصيل.`, `The runner stopped while executing line ${pos.line} and reported the issue in details.`],
        [`راجع الكود في السطر ${pos.line} وتفاصيل المشغّل.`, `Review line ${pos.line} and the runner details.`]
      ),
      evidence: { kind: "runtime", compilerId: null, line: pos.line, column: pos.column, snippet: clip(snippet, 120) }
    };
  }

  return null;
}

function diagnoseOutputMismatch({ step, userCode, snippets, attempt }) {
  const lines = String(userCode || "").split(/\r?\n/);
  const actualText = String(attempt?.result?.text ?? "");
  const expectedText = String(attempt?.expected?.text ?? "");
  const caseInput = String(attempt?.evidence?.input ?? step?.cases?.[0]?.input ?? "");
  const caseNum = Number(attempt?.evidence?.caseNumber || 1);
  const exampleText = normalizeExample(step?.example || step?.canonical);
  const { templateVars } = extractTemplateIdentifiers(step?.template, snippets);

  const actualLines = actualText.split("\n");
  const expectedLines = expectedText.split("\n");
  const diffIdx = expectedLines.findIndex((line, i) => line !== actualLines[i]);
  const outputLineNum = diffIdx >= 0 ? diffIdx + 1 : (actualText ? expectedLines.length + 1 : 1);

  const arCore = `البرنامج اشتغل. أول اختلاف في سطر الناتج رقم ${outputLineNum}.`;
  const enCore = `The program ran. The first difference is on output line ${outputLineNum}.`;

  let learnerLine = 1;
  let learnerColumn = 1;
  let causeAr = "";
  let causeEn = "";
  let traceAr = "";
  let traceEn = "";
  let fixAr = "";
  let fixEn = "";
  let anchors = ["ناتج", "الاختلاف", "output", "line"];

  const expectsMethodReturn = Boolean(step?.template && /\breturn\b/.test(exampleText) && !/\bConsole\.WriteLine\b/.test(exampleText));

  // 1. Empty output
  if (!actualText.trim() && expectedText.trim()) {
    if (expectsMethodReturn && !/\breturn\b/.test(userCode)) {
      learnerLine = lastNonEmptyLine(lines);
      causeAr = "الدالة ما رجّعتش قيمة بأمر return فالناتج فاضي.";
      causeEn = "The method did not return a value with return, leaving the output empty.";
      traceAr = "الكود المحيط مستني القيمة اللي ترجعها الدالة عشان يطبعها.";
      traceEn = "The surrounding code waits for a returned value from your method before printing.";
      fixAr = `أضف أمر return بالقيمة المطلوبة في السطر ${learnerLine}.`;
      fixEn = `Add a return statement with the computed value on line ${learnerLine}.`;
      anchors = ["return", "قيمة", "فاضي", "empty", "method"];
    } else if (!/\bConsole\.Write/.test(userCode) && !step?.template?.split("{{edit}}")[1]?.includes("Console.Write")) {
      learnerLine = lastNonEmptyLine(lines);
      causeAr = "مكان النتيجة فاضي لأن الكود ما استدعاش Console.WriteLine لطباعة النتيجة.";
      causeEn = "The output is empty because Console.WriteLine was not called to print the result.";
      traceAr = "حتى لو حسبت القيمة في متغيّر، الشاشة بتفضل فاضية من غير أمر طباعة.";
      traceEn = "Computing a value in a variable produces no console output unless you print it.";
      fixAr = `اطبع النتيجة المطلوبة باستخدام Console.WriteLine في السطر ${learnerLine}.`;
      fixEn = `Print the result with Console.WriteLine on line ${learnerLine}.`;
      anchors = ["WriteLine", "طباعة", "فاضي", "empty", "print"];
    } else {
      const ifPos = findLineAndColumn(lines, /\bif\b|\bbreak\b|\bcontinue\b/);
      learnerLine = ifPos.line;
      learnerColumn = ifPos.column;
      causeAr = `البرنامج ما طبعش أي سطر في الحالة ${caseNum} (المدخل «${clip(caseInput, 24)}»).`;
      causeEn = `Nothing was printed for case ${caseNum} (input «${clip(caseInput, 24)}»).`;
      traceAr = `راجع الشرط أو الحلقة في السطر ${learnerLine} عشان تتأكد إن التنفيذ بيوصل لأمر الطباعة.`;
      traceEn = `Check the condition or loop on line ${learnerLine} to see why execution skipped printing.`;
      fixAr = `تأكّد إن الحالة «${clip(caseInput, 24)}» بتدخل المسار اللي بيطبع «${clip(expectedText, 24)}».`;
      fixEn = `Ensure input «${clip(caseInput, 24)}» reaches the branch that outputs «${clip(expectedText, 24)}».`;
      anchors = ["شرط", "فاضي", "مدخل", "output", "empty", "branch"];
    }
  }
  // 2. Uninterpolated {name} (missing $)
  else if (/\{[A-Za-z_]\w*\}/.test(actualText) && !/\{[A-Za-z_]\w*\}/.test(expectedText)) {
    const pos = findLineAndColumn(lines, /"[^"]*\{[A-Za-z_]\w*\}/);
    learnerLine = pos.line;
    learnerColumn = pos.column;
    causeAr = `النص اتطبع بالرمز {...} حرفيًا عشان علامة $ ناقصة قبل علامة التنصيص في السطر ${learnerLine}.`;
    causeEn = `The braces {...} were printed literally because $ is missing before the opening quote on line ${learnerLine}.`;
    traceAr = `من غير $ قبل "..."، C# بتعتبر {الاسم} نص عادي مش قيمة متغيّر.`;
    traceEn = `Without $ before "...", C# treats {name} as plain text instead of reading the variable.`;
    fixAr = `حط علامة $ مباشرة قبل علامة التنصيص الافتتاحية في السطر ${learnerLine} (زي $"...").`;
    fixEn = `Place $ right before the opening quote on line ${learnerLine} ($"...").`;
    anchors = ["$", "تنصيص", "قيمة", "interpolation", "dollar", "braces"];
  }
  // 3. Whitespace mismatch (.Trim() missing or extra space)
  else if (actualText !== "" && actualLines.length === expectedLines.length && (actualText.trim() === expectedText.trim() || actualLines.every((l, i) => l.trim() === (expectedLines[i] ?? "").trim()))) {
    const pos = findLineAndColumn(lines, /\bConsole\.Write|\bstring\b|"/);
    learnerLine = pos.line;
    learnerColumn = pos.column;
    const needsTrim = /\.Trim\s*\(/.test(exampleText) && !/\.Trim\s*\(/.test(userCode);
    causeAr = needsTrim
      ? `الكلمات صح، لكن فيه مسافات زيادة في الأطراف لأن .Trim() ناقصة في السطر ${learnerLine}.`
      : `النص مطابق في الحروف، لكن فيه مسافات زيادة أو ناقصة في السطر ${learnerLine}.`;
    causeEn = needsTrim
      ? `The characters match, but surrounding spaces remained because .Trim() is missing on line ${learnerLine}.`
      : `The characters match, but leading or trailing spaces differ on line ${learnerLine}.`;
    traceAr = `ظهر «${clip(actualText, 24)}» والمطلوب «${clip(expectedText, 24)}» بدون مسافات زائدة.`;
    traceEn = `Actual output was «${clip(actualText, 24)}» instead of «${clip(expectedText, 24)}».`;
    fixAr = needsTrim
      ? `استعمل .Trim() على المتغيّر النصي قبل الطباعة في السطر ${learnerLine}.`
      : `شيل المسافات الزيادة أو ظبّط الفواصل في السطر ${learnerLine}.`;
    fixEn = needsTrim
      ? `Call .Trim() on the text value before printing on line ${learnerLine}.`
      : `Check leading/trailing spaces on line ${learnerLine}.`;
    anchors = needsTrim ? ["Trim", "مسافات", "أطراف", "whitespace", "trim"] : ["مسافات", "فواصل", "whitespace", "spaces"];
  }
  // 4. Case mismatch
  else if (actualText.toLowerCase() === expectedText.toLowerCase() && actualText !== expectedText) {
    const pos = findLineAndColumn(lines, /"[^"]+"|\bToLower|\bToUpper/);
    learnerLine = pos.line;
    learnerColumn = pos.column;
    const needsInvariant = /\.ToLowerInvariant\s*\(/.test(exampleText) && !/\.ToLowerInvariant\s*\(/.test(userCode);
    causeAr = needsInvariant
      ? `الحروف صح لكن حالتها (كبير/صغير) مختلفة — ناقص .ToLowerInvariant() في السطر ${learnerLine}.`
      : `المعنى صح لكن حالة الحروف (Capital/small) في السطر ${learnerLine} مختلفة عن المطلوب «${clip(expectedText, 28)}».`;
    causeEn = needsInvariant
      ? `The letters match but their casing differs — .ToLowerInvariant() is missing on line ${learnerLine}.`
      : `The wording matches, but letter casing on line ${learnerLine} differs from «${clip(expectedText, 28)}».`;
    traceAr = `طبع «${clip(actualText, 24)}» بدل «${clip(expectedText, 24)}» — المقارنة بتفرّق بين الحرف الكبير والصغير.`;
    traceEn = `Printed «${clip(actualText, 24)}» instead of «${clip(expectedText, 24)}» — letter case must match.`;
    fixAr = needsInvariant
      ? `استعمل .ToLowerInvariant() في السطر ${learnerLine}.`
      : `طابق حالة الحروف الكبيرة والصغيرة في النص في السطر ${learnerLine}.`;
    fixEn = needsInvariant
      ? `Use .ToLowerInvariant() on line ${learnerLine}.`
      : `Match the exact capitalization required on line ${learnerLine}.`;
    anchors = ["حروف", "حالة", "كبير", "case", "casing", "ToLowerInvariant"];
  }
  // 5. Hardcoded literal / input-ignoring code
  else if ((() => {
    const usesTemplateVar = templateVars.some(v => new RegExp(`\\b${v}\\b`).test(userCode));
    const exampleUsesTemplateVar = templateVars.some(v => new RegExp(`\\b${v}\\b`).test(exampleText));
    const case1Out = String(step?.cases?.[0]?.output ?? "").trim();
    const hasHardcodedCase1 = case1Out && /\b\d+\b|"[^"]+"/.test(userCode) && (
      (caseNum > 1 && actualText.trim() === case1Out) ||
      (!usesTemplateVar && exampleUsesTemplateVar)
    );
    if (!hasHardcodedCase1 && !(!usesTemplateVar && exampleUsesTemplateVar && templateVars.length > 0)) return false;
    const pos = findLineAndColumn(lines, new RegExp(`\\b${case1Out.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b|\\d+|"[^"]+"`));
    learnerLine = pos.line;
    learnerColumn = pos.column;
    const expectedVar = templateVars.find(v => new RegExp(`\\b${v}\\b`).test(exampleText)) || templateVars[0] || "المدخل";
    causeAr = `السطر ${learnerLine} كتب قيمة ثابتة بدل ما يحسبها من المتغيّر «${expectedVar}»، ففشل مع مدخل الحالة ${caseNum} («${clip(caseInput, 20)}»).`;
    causeEn = `Line ${learnerLine} used a fixed literal instead of computing from «${expectedVar}», so it failed on case ${caseNum} (input «${clip(caseInput, 20)}»).`;
    traceAr = `مع المدخل «${clip(caseInput, 20)}» البرنامج طبع «${clip(actualText, 20)}» بدل «${clip(expectedText, 20)}» لأن الناتج ثابت مش مرتبط بالمدخل.`;
    traceEn = `For input «${clip(caseInput, 20)}», it printed «${clip(actualText, 20)}» instead of «${clip(expectedText, 20)}» because the literal ignores the input.`;
    fixAr = `استبدل القيمة الثابتة في السطر ${learnerLine} بتعبير يستخدم «${expectedVar}».`;
    fixEn = `Replace the hardcoded value on line ${learnerLine} with an expression using «${expectedVar}».`;
    anchors = [expectedVar, "ثابت", "متغيّر", "مدخل", "hardcoded", "literal", "input"];
    return true;
  })()) {
    // matched hardcoded literal
  }
  // 6. Integer division truncation (e.g., (a + b) / 2 instead of / 2.0)
  else if ((/\/\s*2\.0\b|\(double\)|2d\b/i.test(exampleText) && /\/\s*\d+\b/.test(userCode) && !/\/\s*\d+\.\d+|\(double\)|\d+d\b/i.test(userCode)) ||
    (/\.\d+/.test(expectedText) && /^-?\d+$/.test(actualText.trim()))) {
    const pos = findLineAndColumn(lines, /\//);
    learnerLine = pos.line;
    learnerColumn = pos.column;
    causeAr = `القسمة في السطر ${learnerLine} بتحصل بين أعداد صحيحة (int / int)، فـ C# بتحذف الكسر وتطلّع «${clip(actualText, 20)}» بدل «${clip(expectedText, 20)}».`;
    causeEn = `Line ${learnerLine} divides two integers (int / int), which truncates decimals to «${clip(actualText, 20)}» instead of «${clip(expectedText, 20)}».`;
    traceAr = `في C# ناتج قسمة عددين صحيحين بيسقط أي جزء عشري قبل الطباعة.`;
    traceEn = `In C#, integer division discards the fractional part before printing.`;
    fixAr = `استخدم عدد عشري في القسمة (مثل 2.0 بدل 2) أو حوّل لـ double في السطر ${learnerLine}.`;
    fixEn = `Use a decimal literal (such as 2.0 instead of 2) or cast to double on line ${learnerLine}.`;
    anchors = ["قسمة", "صحيحة", "عشري", "كسر", "division", "integer", "double", "2.0"];
  }
  // 7. Boundary comparison operator off-by-one (> vs >=, < vs <=, == vs !=)
  else if ((() => {
    const pairs = [
      [/>=/, ">", ">", ">="],
      [/<=/, "<", "<", "<="],
      [/(?<![<>!=])>(?!=)/, ">=", ">=", ">"],
      [/(?<![<>!=])<(?!=)/, "<=", "<=", "<"],
      [/==/, "!=", "!=", "=="],
      [/!=/, "==", "==", "!="]
    ];
    for (const [exRe, userSym, , exSym] of pairs) {
      const userRe = userSym === ">" ? /(?<![<>!=])>(?!=)/ : userSym === "<" ? /(?<![<>!=])<(?!=)/ : new RegExp(userSym.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      if (exRe.test(exampleText) && userRe.test(userCode) && !exRe.test(userCode)) {
        const pos = findLineAndColumn(lines, userRe);
        learnerLine = pos.line;
        learnerColumn = pos.column;
        const includesBoundary = exSym.includes("=");
        causeAr = includesBoundary
          ? `المقارنة «${userSym}» في السطر ${learnerLine} استبعدت قيمة الحدّ («${clip(caseInput, 18)}»)، فطلع «${clip(actualText, 20)}» بدل «${clip(expectedText, 20)}».`
          : `المقارنة «${userSym}» في السطر ${learnerLine} شملت قيمة الحدّ بالخطأ عند المدخل «${clip(caseInput, 18)}»، فطلع «${clip(actualText, 20)}» بدل «${clip(expectedText, 20)}».`;
        causeEn = includesBoundary
          ? `Using «${userSym}» on line ${learnerLine} excluded the exact boundary input («${clip(caseInput, 18)}»), producing «${clip(actualText, 20)}» instead of «${clip(expectedText, 20)}».`
          : `Using «${userSym}» on line ${learnerLine} included the boundary value on input «${clip(caseInput, 18)}», producing «${clip(actualText, 20)}» instead of «${clip(expectedText, 20)}».`;
        traceAr = `عند المدخل «${clip(caseInput, 18)}» علامة «${userSym}» بتدي نتيجة عكس المطلوب لأن الحدّ نفسه مهم.`;
        traceEn = `At input «${clip(caseInput, 18)}», «${userSym}» flips the boundary decision.`;
        fixAr = `استبدل «${userSym}» بـ «${exSym}» في السطر ${learnerLine} عشان تعالج الحدّ صح.`;
        fixEn = `Use «${exSym}» instead of «${userSym}» on line ${learnerLine} to handle the boundary.`;
        anchors = [userSym, exSym, "الحد", "مقارنة", "boundary", "comparison", "line"];
        return true;
      }
    }
    return false;
  })()) {
    // matched boundary operator
  }
  // 8. Arithmetic / logic / index operator mismatch (+ vs *, - vs +, / vs %, && vs ||, off-by-1)
  else if ((() => {
    const opChecks = [
      { exRe: /\*/, userRe: /\+(?!=)/, u: "+", e: "*", arDesc: "جمعت (+) بدل ما تضرب (*)", enDesc: "added (+) instead of multiplying (*)" },
      { exRe: /\*/, userRe: /-(?!=|>)/, u: "-", e: "*", arDesc: "طرحت (-) بدل ما تضرب (*)", enDesc: "subtracted (-) instead of multiplying (*)" },
      { exRe: /\+(?!=)/, userRe: /\*/, u: "*", e: "+", arDesc: "ضربت (*) بدل ما تجمع (+)", enDesc: "multiplied (*) instead of adding (+)" },
      { exRe: /-(?!=|>)/, userRe: /\+(?!=)/, u: "+", e: "-", arDesc: "جمعت (+) بدل ما تطرح (-)", enDesc: "added (+) instead of subtracting (-)" },
      { exRe: /%/, userRe: /\//, u: "/", e: "%", arDesc: "استخدمت القسمة (/) بدل باقي القسمة (%)", enDesc: "used division (/) instead of modulo remainder (%)" },
      { exRe: /\//, userRe: /%/, u: "%", e: "/", arDesc: "استخدمت باقي القسمة (%) بدل القسمة (/)", enDesc: "used modulo (%) instead of division (/)" },
      { exRe: /&&/, userRe: /\|\|/, u: "||", e: "&&", arDesc: "استخدمت OR (||) بدل AND (&&)", enDesc: "used OR (||) instead of AND (&&)" },
      { exRe: /\|\|/, userRe: /&&/, u: "&&", e: "||", arDesc: "استخدمت AND (&&) بدل OR (||)", enDesc: "used AND (&&) instead of OR (||)" }
    ];
    for (const op of opChecks) {
      if (op.exRe.test(exampleText) && op.userRe.test(userCode) && !op.exRe.test(userCode)) {
        const pos = findLineAndColumn(lines, op.userRe);
        learnerLine = pos.line;
        learnerColumn = pos.column;
        causeAr = `في السطر ${learnerLine} ${op.arDesc}، فمع المدخل «${clip(caseInput, 18)}» طلع «${clip(actualText, 20)}» بدل «${clip(expectedText, 20)}».`;
        causeEn = `On line ${learnerLine}, you ${op.enDesc}, so input «${clip(caseInput, 18)}» produced «${clip(actualText, 20)}» instead of «${clip(expectedText, 20)}».`;
        traceAr = `العملية «${op.u}» في السطر ${learnerLine} حسّبت «${clip(actualText, 20)}» بدل المطلوب «${clip(expectedText, 20)}».`;
        traceEn = `The «${op.u}» operator on line ${learnerLine} computed «${clip(actualText, 20)}» instead of «${clip(expectedText, 20)}».`;
        fixAr = `راجع العملية الحسابية أو المنطقية في السطر ${learnerLine} واستخدم «${op.e}» بدل «${op.u}».`;
        fixEn = `Change «${op.u}» to «${op.e}» on line ${learnerLine}.`;
        anchors = [op.u, op.e, "عملية", "السطر", "operator", "line"];
        return true;
      }
    }
    // Off-by-1 index/position (e.g. position instead of position - 1, or Length instead of Length - 1)
    if (/(?:position|Length)\s*-\s*1/.test(exampleText) && !/-\s*1\b/.test(userCode)) {
      const pos = findLineAndColumn(lines, /\b(?:position|Length)\b/);
      learnerLine = pos.line;
      learnerColumn = pos.column;
      causeAr = `السطر ${learnerLine} نسي طرح 1 عند التحويل لفهرس يبدأ من صفر، فالناتج زاح بمقدار 1 («${clip(actualText, 18)}» بدل «${clip(expectedText, 18)}»).`;
      causeEn = `Line ${learnerLine} forgot to subtract 1 for zero-based indexing, shifting the result by 1 («${clip(actualText, 18)}» vs «${clip(expectedText, 18)}»).`;
      traceAr = `الفهرس الأول في المصفوفة يبدأ من 0 مش 1، فالقيمة لازم تنقص 1.`;
      traceEn = `Zero-based indices start at 0 rather than 1, so the position needs - 1.`;
      fixAr = `اطرح 1 في التعبير في السطر ${learnerLine}.`;
      fixEn = `Subtract 1 in the expression on line ${learnerLine}.`;
      anchors = ["فهرس", "صفر", "طرح", "index", "zero", "subtract"];
      return true;
    }
    return false;
  })()) {
    // matched operator mismatch
  }
  // 9. Swapped branch outputs
  else if ((() => {
    const otherCases = (step?.cases || []).map(c => String(c.output || "").trim()).filter(Boolean);
    const matchesOtherBranch = otherCases.length >= 2 && otherCases.includes(actualText.trim()) && actualText.trim() !== expectedText.trim();
    if (!matchesOtherBranch) return false;
    const pos = findLineAndColumn(lines, /\bif\b|\?|\belse\b|"/);
    learnerLine = pos.line;
    learnerColumn = pos.column;
    causeAr = `الناتج في الحالة ${caseNum} طلع «${clip(actualText, 24)}» (نتيجة الفرع التاني!) بدل «${clip(expectedText, 24)}» — فرعي الشرط أو رسالتيهما معكوسين حول السطر ${learnerLine}.`;
    causeEn = `Case ${caseNum} printed «${clip(actualText, 24)}» (the opposite branch!) instead of «${clip(expectedText, 24)}» — the condition or branch outputs around line ${learnerLine} are inverted.`;
    traceAr = `عند المدخل «${clip(caseInput, 18)}» دخل الفرع العكسي وطبع الرسالة المقابلة.`;
    traceEn = `For input «${clip(caseInput, 18)}», execution took the opposite outcome.`;
    fixAr = `بدّل رسالتي فرع if وelse (أو اعكس الشرط) حول السطر ${learnerLine}.`;
    fixEn = `Swap the true and false branch outputs (or invert the condition) around line ${learnerLine}.`;
    anchors = ["فرع", "شرط", "عكس", "معكوس", "branch", "swapped", "inverted"];
    return true;
  })()) {
    // matched swapped branch
  }
  // 10. General token/line diff fallback (non-spoiling!)
  else {
    const exampleLines = exampleText.split(/\r?\n/);
    let diffUserLineIdx = lines.findIndex((line, i) => {
      const a = line.replace(/\s+/g, " ").trim();
      const b = (exampleLines[i] ?? "").replace(/\s+/g, " ").trim();
      return a && b && a !== b;
    });
    if (diffUserLineIdx < 0) diffUserLineIdx = Math.max(0, lines.findIndex(l => l.trim().length > 0));
    learnerLine = diffUserLineIdx + 1;
    const snippet = lines[learnerLine - 1] || "";

    if (actualLines.length !== expectedLines.length) {
      causeAr = `عدد أسطر الناتج (${actualLines.length}) مختلف عن المطلوب (${expectedLines.length}) مع المدخل «${clip(caseInput, 20)}» — راجع السطر ${learnerLine}.`;
      causeEn = `The output line count (${actualLines.length}) differs from expected (${expectedLines.length}) for input «${clip(caseInput, 20)}» — check line ${learnerLine}.`;
      traceAr = `السطر ${learnerLine} («${clip(snippet, 32)}») أنتج ${actualLines.length} سطر بدل ${expectedLines.length}.`;
      traceEn = `Line ${learnerLine} («${clip(snippet, 32)}») produced ${actualLines.length} lines instead of ${expectedLines.length}.`;
      fixAr = `راجع شروط التكرار أو الطباعة في السطر ${learnerLine} وقارن الناتج الفعلي بالمطلوب.`;
      fixEn = `Review the loop or print logic on line ${learnerLine} against the expected lines.`;
      anchors = ["أسطر", "ناتج", "السطر", "lines", "output", String(learnerLine)];
    } else {
      causeAr = `السطر ${learnerLine} طلع «${clip(actualText, 24)}» بدل المطلوب «${clip(expectedText, 24)}» مع المدخل «${clip(caseInput, 20)}».`;
      causeEn = `Line ${learnerLine} produced «${clip(actualText, 24)}» instead of «${clip(expectedText, 24)}» for input «${clip(caseInput, 20)}».`;
      traceAr = `في الحالة ${caseNum} مدخلها «${clip(caseInput, 20)}»، التعبير في السطر ${learnerLine} حسب قيمة مختلفة عن المتوقع.`;
      traceEn = `In case ${caseNum} with input «${clip(caseInput, 20)}», the expression on line ${learnerLine} evaluated differently.`;
      fixAr = `راجع الصيغة أو الفواصل أو التعبير في السطر ${learnerLine} وقارن «${clip(actualText, 20)}» بـ «${clip(expectedText, 20)}».`;
      fixEn = `Check the expression and formatting on line ${learnerLine} comparing «${clip(actualText, 20)}» to «${clip(expectedText, 20)}».`;
      anchors = ["اختلاف", "السطر", "ناتج", "output", "line", String(learnerLine)];
    }
  }

  const snippet = lines[learnerLine - 1] || "";
  const summary = [`${arCore} ${causeAr}`, `${enCore} ${causeEn}`];

  return {
    kind: "output",
    learnerLine,
    learnerColumn,
    offendingSnippet: safeSnippet(snippet, step?.example, 72),
    compilerId: null,
    pinpointLabel: makePinpointLabel(learnerLine, safeSnippet(snippet, step?.example, 64)),
    summary,
    anchors,
    options: buildOptions(summary, [traceAr, traceEn], [fixAr, fixEn]),
    evidence: {
      kind: "output",
      compilerId: null,
      line: learnerLine,
      column: learnerColumn,
      snippet: safeSnippet(snippet, step?.example, 120),
      caseNumber: caseNum,
      input: clip(caseInput, 120),
      actual: clip(actualText, 120),
      expected: clip(expectedText, 120)
    }
  };
}

export function diagnoseCsharpAttempt({ lab, step, userCode, snippets, attempt, language = "ar" } = {}) {
  if (!step || !attempt) return null;
  const compilerOrRuntime = diagnoseCompilerOrRuntime({ lab, step, userCode: String(userCode || ""), snippets, attempt, language });
  if (compilerOrRuntime) return compilerOrRuntime;
  if (attempt.result == null && attempt.expected == null) return null;
  return diagnoseOutputMismatch({ lab, step, userCode: String(userCode || ""), snippets, attempt, language });
}

export function buildCsharpHintOptions({ lab, step, userCode = "", snippets = {}, attempt = null, stage = 1 } = {}) {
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
    const firstFallback = [hintAr, hintEn];
    const secondFallback = [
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
    const fallback = stage === 1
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
  const varHintPartsAr = [];
  const varHintPartsEn = [];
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

  const fallback = stage === 1 ? [stage1Ar, stage1En] : [stage2Ar, stage2En];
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
  const sanitized = (text, fallbackText) => (exampleText && String(text || "").includes(exampleText)) ? fallbackText : text;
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

export function usableCsharpNarration(text, { language = "ar", anchors = [], example = "", prior = [] } = {}) {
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

  const canonical = value => String(value || "").replace(/[\s\p{Punctuation}]/gu, "").toLowerCase();
  const priorList = Array.isArray(prior) ? prior : [prior];
  if (priorList.some(item => typeof item === "string" && item.trim() && canonical(item) === canonical(candidate))) return false;

  const anchorList = Array.isArray(anchors) ? anchors.filter(a => typeof a === "string" && a.trim().length >= 2) : [];
  if (anchorList.length > 0) {
    const lower = candidate.toLowerCase();
    if (!anchorList.some(anchor => lower.includes(anchor.toLowerCase()))) return false;
  }

  return true;
}
