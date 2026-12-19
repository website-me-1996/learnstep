// Pure ESM, zero-dependency, line-targeted diagnostic engine for HTML, CSS,
// JavaScript, SQL/Database, C#, and Angular/TypeScript.

const DICTIONARIES = {
  htmlTags: [
    "html", "head", "title", "meta", "link", "style", "body",
    "h1", "h2", "h3", "h4", "h5", "h6", "p", "div", "span",
    "a", "img", "ul", "ol", "li", "table", "tr", "th", "td", "thead", "tbody",
    "form", "input", "label", "button", "select", "option", "textarea",
    "strong", "em", "mark", "del", "ins", "sub", "sup", "br", "hr",
    "header", "nav", "main", "section", "article", "footer", "aside",
    "figure", "figcaption", "audio", "video", "source", "canvas", "svg", "iframe"
  ],
  cssProps: [
    "color", "background", "background-color", "background-image", "background-size",
    "font-size", "font-family", "font-weight", "font-style", "line-height",
    "text-align", "text-decoration", "letter-spacing",
    "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
    "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
    "border", "border-radius", "border-color", "border-width", "border-style",
    "width", "height", "max-width", "min-width", "max-height", "min-height",
    "display", "position", "top", "right", "bottom", "left", "z-index",
    "flex", "flex-direction", "flex-wrap", "justify-content", "align-items", "gap",
    "grid", "grid-template-columns", "grid-template-rows", "grid-gap",
    "opacity", "box-shadow", "text-shadow", "transition", "transform", "animation",
    "cursor", "overflow", "object-fit", "box-sizing", "visibility", "float", "clear"
  ],
  jsKeywords: [
    "const", "let", "var", "function", "return", "if", "else", "for", "while",
    "switch", "case", "break", "continue", "try", "catch", "finally", "throw",
    "async", "await", "import", "export", "default", "class", "constructor",
    "true", "false", "null", "undefined", "typeof", "instanceof", "new", "this",
    "console", "document", "window", "Math", "Array", "Object", "String",
    "Number", "Boolean", "JSON", "Promise", "fetch", "Map", "Set",
    "querySelector", "querySelectorAll", "getElementById", "addEventListener",
    "textContent", "innerHTML", "createElement", "appendChild", "classList",
    "push", "pop", "map", "filter", "reduce", "forEach", "find", "includes", "length"
  ],
  sqlKeywords: [
    "SELECT", "FROM", "WHERE", "INSERT", "INTO", "VALUES", "UPDATE", "SET",
    "DELETE", "CREATE", "TABLE", "ALTER", "DROP", "JOIN", "INNER", "LEFT",
    "RIGHT", "FULL", "CROSS", "ON", "GROUP", "BY", "HAVING", "ORDER", "ASC",
    "DESC", "LIMIT", "OFFSET", "DISTINCT", "AS", "AND", "OR", "NOT", "IN",
    "BETWEEN", "LIKE", "ILIKE", "IS", "NULL", "COUNT", "SUM", "AVG", "MIN",
    "MAX", "BEGIN", "COMMIT", "ROLLBACK", "SAVEPOINT", "RETURNING", "PRIMARY",
    "KEY", "FOREIGN", "REFERENCES", "UNIQUE", "CHECK", "DEFAULT", "WITH",
    "RECURSIVE", "OVER", "PARTITION", "CASE", "WHEN", "THEN", "ELSE", "END",
    "COALESCE", "CAST", "EXISTS", "EXPLAIN", "ANALYZE"
  ],
  csharpSymbols: [
    "Console", "WriteLine", "Write", "ReadLine", "string", "int", "double",
    "decimal", "bool", "char", "var", "if", "else", "for", "foreach", "while",
    "break", "continue", "return", "class", "void", "public", "private",
    "static", "new", "true", "false", "null", "List", "Dictionary", "Queue",
    "Stack", "HashSet", "TryParse", "Parse", "Length", "Count", "Add",
    "Enqueue", "Dequeue", "Push", "Pop", "ContainsKey", "GetLength"
  ],
  angularSymbols: [
    "Component", "Injectable", "input", "output", "model", "signal", "computed",
    "effect", "inject", "NgModule", "CommonModule", "ReactiveFormsModule",
    "FormGroup", "FormControl", "Validators", "HttpClient", "provideHttpClient",
    "withFetch", "toSignal", "asReadonly", "standalone", "template", "templateUrl",
    "imports", "selector", "styleUrl", "track", "required", "nonNullable",
    "CanActivateFn", "Routes", "Router", "HttpInterceptorFn",
    "string", "number", "boolean", "void", "any", "unknown", "never",
    "interface", "type", "readonly", "enum", "implements", "extends",
    "private", "public", "protected", "override", "abstract", "keyof"
  ]
} as const;

const VOID_HTML_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img",
  "input", "link", "meta", "param", "source", "track", "wbr"
]);

export interface LineDiffResult {
  lineNumber: number;
  focusIndex: number;
  userLine: string;
  expectedLine: string;
  beforeLine: string;
  isUnchangedFromBefore: boolean;
}

export interface LanguageDiagnosis {
  kind: "typo" | "syntax" | "delimiter" | "scope";
  lineNumber: number;
  userSnippet: string;
  tier1: string;
  tier2: string;
  tier3: string;
}

export interface TokenPrediction {
  isPrefix: boolean;
  nextToken: string;
  preview: string;
  remainderLength: number;
  message: string;
}

export interface CoachEvaluation {
  detected: boolean;
  kind: string;
  lineNumber: number;
  userSnippet: string;
  nextTokenPreview: string;
  message: string;
}

function arNum(n: number): string {
  const digits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  return String(n).replace(/\d/g, d => digits[+d]);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] = b.charAt(i - 1) === a.charAt(j - 1)
        ? matrix[i - 1][j - 1]
        : Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
    }
  }
  return matrix[b.length][a.length];
}

function findClosestMatch(word: string, dict: readonly string[], maxDist = 2, caseSensitive = false): { match: string; distance: number; caseMismatch: boolean } | null {
  if (!word || !dict.length) return null;
  let best: { match: string; distance: number; caseMismatch: boolean } | null = null;
  const wLower = word.toLowerCase();
  for (const cand of dict) {
    if (cand.toLowerCase() === wLower) {
      if (caseSensitive && word !== cand) return { match: cand, distance: 0, caseMismatch: true };
      return null;
    }
  }
  const wCmp = caseSensitive ? word : wLower;
  for (const cand of dict) {
    const cCmp = caseSensitive ? cand : cand.toLowerCase();
    const d = levenshtein(wCmp, cCmp);
    if (d <= maxDist && (best === null || d < best.distance)) {
      best = { match: cand, distance: d, caseMismatch: false };
    }
  }
  return best;
}

function normalizeLines(code: string): string[] {
  return String(code || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function clipSnippet(str: string, max = 64): string {
  const s = String(str || "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function normalizeLang(lang: string): string {
  const k = String(lang || "").toLowerCase();
  if (k === "sql" || k === "database" || k === "db") return "database";
  if (k === "javascript" || k === "js") return "js";
  if (k === "typescript" || k === "ts" || k === "angular") return "angular";
  if (k === "c#" || k === "csharp" || k === "cs") return "csharp";
  if (k === "css") return "css";
  return "html";
}

export function analyzeLineDiff(userCode: string, beforeCode = "", targetCode = ""): LineDiffResult {
  const uLines = normalizeLines(userCode);
  const bLines = normalizeLines(beforeCode);
  const tLines = normalizeLines(targetCode);

  let targetEditIndex = -1;
  const maxBT = Math.max(bLines.length, tLines.length);
  for (let i = 0; i < maxBT; i++) {
    if ((bLines[i] || "").trim() !== (tLines[i] || "").trim()) {
      targetEditIndex = i;
      break;
    }
  }

  let diffIndex = -1;
  const maxUT = Math.max(uLines.length, tLines.length);
  for (let j = 0; j < maxUT; j++) {
    if ((uLines[j] || "").trim() !== (tLines[j] || "").trim()) {
      diffIndex = j;
      break;
    }
  }

  let focusIndex = diffIndex >= 0 ? diffIndex : (targetEditIndex >= 0 ? targetEditIndex : 0);
  if (targetEditIndex >= 0 && uLines[targetEditIndex] !== undefined &&
      (uLines[targetEditIndex] || "").trim() !== (tLines[targetEditIndex] || "").trim()) {
    focusIndex = targetEditIndex;
  }

  const expectedLine = (tLines[focusIndex] !== undefined ? tLines[focusIndex] : (tLines[0] || "")).trim();
  let userLine = (uLines[focusIndex] !== undefined ? uLines[focusIndex] : "").trim();
  const beforeLine = (bLines[focusIndex] !== undefined ? bLines[focusIndex] : "").trim();

  if (expectedLine && !userLine && uLines.length > 0) {
    let bestIdx = -1;
    let bestScore = Infinity;
    for (let k = 0; k < uLines.length; k++) {
      const cand = uLines[k].trim();
      if (!cand) continue;
      const dist = levenshtein(cand.slice(0, 48), expectedLine.slice(0, 48));
      if (dist < bestScore) {
        bestScore = dist;
        bestIdx = k;
      }
    }
    if (bestIdx >= 0 && bestScore < expectedLine.length * 0.75) {
      focusIndex = bestIdx;
      userLine = uLines[bestIdx].trim();
    }
  }

  return {
    lineNumber: focusIndex + 1,
    focusIndex,
    userLine,
    expectedLine,
    beforeLine,
    isUnchangedFromBefore: !!beforeLine && userLine === beforeLine && expectedLine !== beforeLine
  };
}

function tokenizeSimple(line: string): string[] {
  return String(line || "").match(/[A-Za-z_@$][\w-]*|\d+(?:\.\d+)?|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|<=|>=|===|!==|==|!=|=>|[^\s]/g) || [];
}

export function predictNextToken(userLine: string, expectedLine: string, language: string): TokenPrediction | null {
  const u = String(userLine || "").trim();
  const e = String(expectedLine || "").trim();
  if (!u || !e || u === e) return null;

  const lang = normalizeLang(language);
  const normU = u.replace(/'/g, '"');
  const normE = e.replace(/'/g, '"');
  if (normE.indexOf(normU) === 0 && normE.length > normU.length) {
    const remainder = e.slice(u.length).trim();
    const nextTokens = tokenizeSimple(remainder);
    const nextTok = nextTokens[0] || remainder.slice(0, 12);
    const preview = nextTokens.slice(0, 2).join(" ");
    let hint = "";
    if (u.endsWith(".")) {
      hint = `توقّفت عند النقطة في «${clipSnippet(u, 36)}» — المتوقع بعدها اسم عضو/دالة تبدأ بـ \`${nextTok}\` لتكمل المهمة.`;
    } else if (u.endsWith("(") || u.endsWith("[") || u.endsWith("{")) {
      hint = `فتحت \`${u.slice(-1)}\` ووقفت هنا — الخطوة التالية كتابة ما بداخلها ثم إغلاقها.`;
    } else if (u.endsWith(":") || u.endsWith("=")) {
      hint = `توقّفت بعد \`${u.slice(-1)}\` — القيمة المتوقعة هنا هي \`${nextTok}\` وما يتبعها.`;
    } else if (lang === "html" && u.endsWith("<")) {
      hint = "فتحت قوس وسم `<` — أي وسم يناسب هذه الخطوة؟";
    } else if (remainder === ";" || remainder === "}" || remainder === ")" || remainder === '";') {
      hint = `اقتربت جدًا من نهاية السطر — لم يتبقَّ سوى علامة الإغلاق \`${remainder}\`.`;
    } else {
      hint = `ما كتبته بداية سليمة للسطر؛ الرمز التالي المتوقع بعده هو \`${nextTok}\`.`;
    }
    return { isPrefix: true, nextToken: nextTok, preview, remainderLength: remainder.length, message: hint };
  }

  const uToks = tokenizeSimple(u);
  const eToks = tokenizeSimple(e);
  let common = 0;
  while (common < uToks.length && common < eToks.length &&
         uToks[common].replace(/'/g, '"') === eToks[common].replace(/'/g, '"')) {
    common++;
  }
  if (common > 0 && common === uToks.length && uToks.length < eToks.length) {
    const nextExpected = eToks[common];
    return {
      isPrefix: true,
      nextToken: nextExpected,
      preview: eToks.slice(common, common + 2).join(" "),
      remainderLength: eToks.slice(common).join(" ").length,
      message: `التتابع الذي بدأته صحيح حتى \`${uToks[common - 1]}\` — يتوقع المحرك بعدها \`${nextExpected}\`.`
    };
  }
  return null;
}

function diagnoseHtml(userCode: string): LanguageDiagnosis | null {
  const lines = normalizeLines(userCode);
  const stack: { tag: string; line: number }[] = [];
  const tagRe = /<\/?([a-zA-Z0-9]+)(\s[^>]*)?\/?>/g;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const cleanLine = lines[i].replace(/<!--[\s\S]*?-->/g, "").replace(/<!doctype[^>]*>/gi, "");

    for (const tagStr of cleanLine.match(/<[a-zA-Z0-9]+[^>]*>/g) || []) {
      const dq = (tagStr.match(/"/g) || []).length;
      const sq = (tagStr.match(/'/g) || []).length;
      if (dq % 2 !== 0 || sq % 2 !== 0) {
        return {
          kind: "delimiter",
          lineNumber: lineNum,
          userSnippet: tagStr,
          tier1: `في السطر ${arNum(lineNum)} فتحت علامة تنصيص داخل \`${clipSnippet(tagStr, 40)}\` ولم تغلقها.`,
          tier2: `قيم الخصائص في HTML تحتاج علامتي تنصيص متطابقتين. راجع علامة التنصيص المفتوحة في السطر ${arNum(lineNum)}.`,
          tier3: `أغلق علامة التنصيص داخل \`${clipSnippet(tagStr, 40)}\` قبل \`>\`.`
        };
      }
    }

    if (/<[a-zA-Z0-9]+(?:\s+[^>]*)?$/.test(cleanLine.trim())) {
      return {
        kind: "delimiter",
        lineNumber: lineNum,
        userSnippet: cleanLine.trim(),
        tier1: `في السطر ${arNum(lineNum)} بدأ الوسم \`${clipSnippet(cleanLine.trim(), 36)}\` دون علامة إغلاق القوس \`>\`.`,
        tier2: `أضف علامة \`>\` في نهاية وسم السطر ${arNum(lineNum)} حتى يفهم المتصفح حدود الوسم.`,
        tier3: `أغلق قوس الزاوية بوضع \`>\` في نهاية الوسم بالسطر ${arNum(lineNum)}.`
      };
    }

    const bodyIdx = userCode.search(/<body\b/i);
    const titleIdx = userCode.search(/<title\b/i);
    if (bodyIdx >= 0 && titleIdx > bodyIdx) {
      const titleLine = userCode.slice(0, titleIdx).split("\n").length;
      return {
        kind: "scope",
        lineNumber: titleLine,
        userSnippet: (lines[titleLine - 1] || "").trim(),
        tier1: `في السطر ${arNum(titleLine)} وضعت \`<title>\` داخل \`<body>\`؛ المتصفح يتوقعه داخل \`<head>\`.`,
        tier2: `انقل وسم \`<title>\` من السطر ${arNum(titleLine)} إلى داخل قسم \`<head>\`.`,
        tier3: `انقل سطر \`<title>...</title>\` ليصبح قبل \`</head>\`.`
      };
    }

    tagRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = tagRe.exec(cleanLine)) !== null) {
      const full = m[0];
      const tagName = m[1].toLowerCase();
      const isClosing = full.charAt(1) === "/";
      const isVoid = full.slice(-2) === "/>" || VOID_HTML_TAGS.has(tagName);
      if (!isClosing) {
        if (!(DICTIONARIES.htmlTags as readonly string[]).includes(tagName)) {
          const closeTag = findClosestMatch(tagName, DICTIONARIES.htmlTags, 2, false);
          if (closeTag) {
            return {
              kind: "typo",
              lineNumber: lineNum,
              userSnippet: full,
              tier1: `في السطر ${arNum(lineNum)} كتبت \`<${tagName}>\` — هذا الوسم غير قياسي، والأقرب لما تقصده هو \`<${closeTag.match}>\`.`,
              tier2: `صحّح تهجئة الوسم في السطر ${arNum(lineNum)} من \`${tagName}\` إلى \`${closeTag.match}\`.`,
              tier3: `بدّل \`<${tagName}>\` إلى \`<${closeTag.match}>\` في السطر ${arNum(lineNum)}.`
            };
          }
        }
        if (!isVoid) stack.push({ tag: tagName, line: lineNum });
      } else {
        if (!stack.length) {
          return {
            kind: "syntax",
            lineNumber: lineNum,
            userSnippet: full,
            tier1: `في السطر ${arNum(lineNum)} أغلقت وسم \`</${tagName}>\` ولم يكن مفتوحًا قبله.`,
            tier2: `تأكّد من وجود وسم الفتح \`<${tagName}>\` قبل السطر ${arNum(lineNum)}.`,
            tier3: `أضف \`<${tagName}>\` أو احذف الإغلاق الزائد في السطر ${arNum(lineNum)}.`
          };
        }
        const top = stack.pop()!;
        if (top.tag !== tagName) {
          return {
            kind: "syntax",
            lineNumber: lineNum,
            userSnippet: full,
            tier1: `تعارض في السطر ${arNum(lineNum)}: فتحت \`<${top.tag}>\` في السطر ${arNum(top.line)} لكنك أغلقته بـ \`</${tagName}>\`.`,
            tier2: `المتصفح ينتظر إغلاق آخر وسم فُتح أولًا (\`</${top.tag}>\`). راجع السطر ${arNum(lineNum)}.`,
            tier3: `استبدل \`</${tagName}>\` في السطر ${arNum(lineNum)} بـ \`</${top.tag}>\`.`
          };
        }
      }
    }
  }

  const unclosed = stack.filter(item => !["html", "head", "body"].includes(item.tag));
  if (unclosed.length) {
    const u = unclosed[unclosed.length - 1];
    return {
      kind: "delimiter",
      lineNumber: u.line,
      userSnippet: `<${u.tag}>`,
      tier1: `في السطر ${arNum(u.line)} فتحت \`<${u.tag}>\` وتركته بلا إغلاق.`,
      tier2: `أضف وسم الإغلاق \`</${u.tag}>\` لإغلاق العنصر المفتوح في السطر ${arNum(u.line)}.`,
      tier3: `أغلق العنصر بإضافة \`</${u.tag}>\` بعد محتوى السطر ${arNum(u.line)}.`
    };
  }
  return null;
}

function diagnoseCss(userCode: string): LanguageDiagnosis | null {
  const lines = normalizeLines(userCode);
  let braceDepth = 0;
  let lastOpenBraceLine = 1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\/\*[\s\S]*?\*\//g, "").trim();
    const lineNum = i + 1;
    if (!line) continue;

    for (const ch of line) {
      if (ch === "{") { braceDepth++; lastOpenBraceLine = lineNum; }
      else if (ch === "}") braceDepth--;
    }
    if (braceDepth < 0) {
      return {
        kind: "delimiter",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} يوجد قوس إغلاق \`}\` ليس له قوس فتح \`{\` قبله.`,
        tier2: `راجع الأقواس المعقوفة في السطر ${arNum(lineNum)} واحذف \`}\` الزائد.`,
        tier3: `احذف القوس \`}\` الزائد أو افتح القاعدة بـ \`{\`.`
      };
    }

    let declSection = line;
    if (line.includes("{")) declSection = (line.split("{")[1] || "").replace(/\}\s*$/, "").trim();
    else if (braceDepth === 0 || line === "}") declSection = "";

    if (declSection) {
      const missingColon = declSection.match(/^([a-zA-Z-]+)\s+([^:;{}]+);?$/);
      if (missingColon) {
        return {
          kind: "syntax",
          lineNumber: lineNum,
          userSnippet: declSection,
          tier1: `في السطر ${arNum(lineNum)} كتبت \`${declSection}\` بدون نقطتين \`:\` بين اسم الخاصية والقيمة.`,
          tier2: `أضف نقطتين \`:\` بعد \`${missingColon[1]}\` في السطر ${arNum(lineNum)}.`,
          tier3: `صحّح السطر ليصبح \`${missingColon[1]}: ${missingColon[2].trim()};\`.`
        };
      }
      const propMatch = declSection.match(/^([a-zA-Z-]+)\s*:/);
      if (propMatch) {
        const prop = propMatch[1];
        if (!(DICTIONARIES.cssProps as readonly string[]).includes(prop.toLowerCase())) {
          const closeProp = findClosestMatch(prop, DICTIONARIES.cssProps, 2, false);
          if (closeProp) {
            return {
              kind: "typo",
              lineNumber: lineNum,
              userSnippet: prop,
              tier1: `في السطر ${arNum(lineNum)} كتبت الخاصية \`${prop}\` — محرك CSS يتجاهلها لوجود خطأ إملائي، والأقرب هو \`${closeProp.match}\`.`,
              tier2: `صحّح اسم الخاصية في السطر ${arNum(lineNum)} من \`${prop}\` إلى \`${closeProp.match}\`.`,
              tier3: `في السطر ${arNum(lineNum)} بدّل \`${prop}\` إلى \`${closeProp.match}\`.`
            };
          }
        }
        if (!declSection.endsWith(";") && !line.includes("}")) {
          const nextNonEmpty = lines.slice(i + 1).map(l => l.trim()).find(Boolean) || "";
          if (/^[a-zA-Z-]+\s*:/.test(nextNonEmpty)) {
            return {
              kind: "delimiter",
              lineNumber: lineNum,
              userSnippet: declSection,
              tier1: `في السطر ${arNum(lineNum)} نسيت \`;\` في نهاية \`${clipSnippet(declSection, 36)}\`.`,
              tier2: `غياب \`;\` يدمج السطرين معًا ويسقطهما. أضف \`;\` في نهاية السطر ${arNum(lineNum)}.`,
              tier3: `أضف فاصلة منقوطة \`;\` في نهاية السطر ${arNum(lineNum)}.`
            };
          }
        }
      }
    }
  }

  if (braceDepth > 0) {
    return {
      kind: "delimiter",
      lineNumber: lastOpenBraceLine,
      userSnippet: (lines[lastOpenBraceLine - 1] || "").trim(),
      tier1: `فتحت كتلة تنسيق \`{\` في السطر ${arNum(lastOpenBraceLine)} ولم تغلقها بـ \`}\`.`,
      tier2: `أغلق القوس المفتوح في السطر ${arNum(lastOpenBraceLine)} بعلامة \`}\`.`,
      tier3: `أضف قوس الإغلاق \`}\` في نهاية القاعدة.`
    };
  }
  return null;
}

function diagnoseJsLike(userCode: string, isAngular: boolean): LanguageDiagnosis | null {
  const lines = normalizeLines(userCode);
  const parenStack: number[] = [];
  const braceStack: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\/\/.*$/, "").trim();
    const lineNum = i + 1;
    if (!line) continue;

    if (isAngular) {
      if (/\{\{[^}]*$/.test(line)) {
        return {
          kind: "delimiter",
          lineNumber: lineNum,
          userSnippet: line,
          tier1: `في السطر ${arNum(lineNum)} فتحت ربط القالب \`{{\` دون إغلاقه بـ \`}}\`.`,
          tier2: `أغلق قوسي الاستيفاء \`}}\` في السطر ${arNum(lineNum)}.`,
          tier3: `أضف \`}}\` في نهاية التعبير بالسطر ${arNum(lineNum)}.`
        };
      }
      if (/@for\s*\((?![^)]*\btrack\b)[^)]*\)/.test(line)) {
        return {
          kind: "syntax",
          lineNumber: lineNum,
          userSnippet: line,
          tier1: `في السطر ${arNum(lineNum)} كتبت حلقة \`@for\` بدون عبارة \`track\`.`,
          tier2: `يفرض Angular وجود \`track\` داخل \`@for\` لتتبع العناصر بكفاءة.`,
          tier3: `أضف تعبير \`track\` مثل \`; track item.id\` داخل \`@for\` بالسطر ${arNum(lineNum)}.`
        };
      }
    }

    if (/\bif\s*\([^)]*?[^!=<>]=[^=][^)]*?\)/.test(line)) {
      return {
        kind: "syntax",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} كتبت \`=\` واحدة داخل شرط \`if\` — هذا إسناد وليس مقارنة!`,
        tier2: `استبدل \`=\` بـ \`===\` داخل شرط \`if\` في السطر ${arNum(lineNum)}.`,
        tier3: `في السطر ${arNum(lineNum)} استبدل \`=\` المفردة بـ \`===\`.`
      };
    }

    if (/\bif\s*\([^)]*\)\s*;/.test(line)) {
      return {
        kind: "scope",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} وضعت \`;\` مباشرة بعد قوس \`if (...)\` مما ينهي الشرط فورًا.`,
        tier2: `احذف الفاصلة المنقوطة \`;\` التي بعد القوس مباشرة في السطر ${arNum(lineNum)}.`,
        tier3: `أزل \`;\` بعد \`)\` في السطر ${arNum(lineNum)}.`
      };
    }

    const noEscapes = line.replace(/\\./g, "");
    const dq = (noEscapes.match(/"/g) || []).length;
    const sq = (noEscapes.match(/'/g) || []).length;
    if (dq % 2 !== 0 || sq % 2 !== 0) {
      const qChar = dq % 2 !== 0 ? '"' : "'";
      return {
        kind: "delimiter",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} فتحت نصًا بعلامة \`${qChar}\` ولم تغلقها.`,
        tier2: `أغلق النص في السطر ${arNum(lineNum)} بعلامة \`${qChar}\` مطابقة.`,
        tier3: `أضف \`${qChar}\` لإغلاق النص بالسطر ${arNum(lineNum)}.`
      };
    }

    const dict = isAngular ? [...DICTIONARIES.jsKeywords, ...DICTIONARIES.angularSymbols] : DICTIONARIES.jsKeywords;
    for (const word of line.match(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g) || []) {
      if (!(dict as readonly string[]).includes(word) && word.length >= 4) {
        const closeWord = findClosestMatch(word, dict, 1, isAngular);
        if (closeWord && !/^(item|name|city|price|score|count|title|value|index|total|movie|seat|degree|message|result)$/i.test(word)) {
          return {
            kind: "typo",
            lineNumber: lineNum,
            userSnippet: word,
            tier1: `في السطر ${arNum(lineNum)} كتبت \`${word}\` — هل تقصد \`${closeWord.match}\`؟`,
            tier2: `راجع تهجئة \`${word}\` في السطر ${arNum(lineNum)}؛ حرف واحد خطأ يمنع المحرك من التعرف عليها.`,
            tier3: `في السطر ${arNum(lineNum)} عدّل \`${word}\` إلى \`${closeWord.match}\`.`
          };
        }
      }
    }

    const stripped = noEscapes.replace(/"[^"]*"|'[^']*'/g, "");
    for (const ch of stripped) {
      if (ch === "(") parenStack.push(lineNum);
      else if (ch === ")") {
        if (!parenStack.length) {
          return {
            kind: "delimiter",
            lineNumber: lineNum,
            userSnippet: line,
            tier1: `في السطر ${arNum(lineNum)} يوجد قوس إغلاق \`)\` زائد بلا قوس فتح قبله.`,
            tier2: `احذف القوس \`)\` الزائد في السطر ${arNum(lineNum)}.`,
            tier3: `أزل القوس \`)\` غير المقابل في السطر ${arNum(lineNum)}.`
          };
        }
        parenStack.pop();
      } else if (ch === "{") braceStack.push(lineNum);
      else if (ch === "}") {
        if (!braceStack.length) {
          return {
            kind: "delimiter",
            lineNumber: lineNum,
            userSnippet: line,
            tier1: `في السطر ${arNum(lineNum)} يوجد قوس كتلة \`}\` بلا قوس فتح \`{\` قبله.`,
            tier2: `احذف القوس \`}\` الزائد في السطر ${arNum(lineNum)}.`,
            tier3: `أزل القوس \`}\` غير المقابل في السطر ${arNum(lineNum)}.`
          };
        }
        braceStack.pop();
      }
    }
  }

  if (parenStack.length) {
    const pLine = parenStack[parenStack.length - 1];
    return {
      kind: "delimiter",
      lineNumber: pLine,
      userSnippet: (lines[pLine - 1] || "").trim(),
      tier1: `في السطر ${arNum(pLine)} فتحت قوسًا \`(\` ولم تغلقه بـ \`)\`.`,
      tier2: `أغلق القوس المفتوح في السطر ${arNum(pLine)} بعلامة \`)\`.`,
      tier3: `أضف \`)\` لإغلاق القوس في السطر ${arNum(pLine)}.`
    };
  }
  if (braceStack.length) {
    const bLine = braceStack[braceStack.length - 1];
    return {
      kind: "delimiter",
      lineNumber: bLine,
      userSnippet: (lines[bLine - 1] || "").trim(),
      tier1: `في السطر ${arNum(bLine)} فتحت كتلة \`{\` ولم تغلقها بـ \`}\`.`,
      tier2: `أغلق الكتلة المفتوحة في السطر ${arNum(bLine)} بعلامة \`}\`.`,
      tier3: `أضف \`}\` في نهاية الكتلة التي بدأت بالسطر ${arNum(bLine)}.`
    };
  }
  return null;
}

function diagnoseSql(userCode: string): LanguageDiagnosis | null {
  const lines = normalizeLines(userCode);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/--.*$/, "").trim();
    const lineNum = i + 1;
    if (!line) continue;

    if (/=\s*NULL\b|!=\s*NULL\b|<>\s*NULL\b/i.test(line)) {
      return {
        kind: "syntax",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} قارنت بـ \`= NULL\` — في SQL نستخدم \`IS NULL\` أو \`IS NOT NULL\`.`,
        tier2: `استبدل المقارنة في السطر ${arNum(lineNum)} بـ \`IS NULL\` أو \`IS NOT NULL\`.`,
        tier3: `غيّر المقارنة إلى \`IS NULL\` أو \`IS NOT NULL\` في السطر ${arNum(lineNum)}.`
      };
    }
    const danger = /^\s*(UPDATE|DELETE)\b/i.exec(line);
    if (danger && !/\bWHERE\b/i.test(userCode)) {
      return {
        kind: "scope",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `انتبه في السطر ${arNum(lineNum)}: أمر \`${danger[1].toUpperCase()}\` بدون \`WHERE\` سيؤثر على كل صفوف الجدول.`,
        tier2: `أضف شرط \`WHERE\` لتحديد الصفوف المقصودة فقط قبل التنفيذ.`,
        tier3: `أضف \`WHERE ...\` لتقييد الصفوف المستهدفة.`
      };
    }
    const sq = (line.replace(/''/g, "").match(/'/g) || []).length;
    if (sq % 2 !== 0) {
      return {
        kind: "delimiter",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} فتحت نص SQL بعلامة \`'\` ولم تغلقها.`,
        tier2: `أغلق النص بعلامة \`'\` مفردة في السطر ${arNum(lineNum)}.`,
        tier3: `أضف \`'\` لإغلاق النص في السطر ${arNum(lineNum)}.`
      };
    }
    // Check SQL keyword typos only in clause-leading positions outside quoted string literals
    // (never after FROM/JOIN/INTO/TABLE/AS/dot/comma where identifiers legitimately appear).
    const unquoted = line.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"/g, " ");
    const tokens = unquoted.match(/[A-Za-z_][A-Za-z0-9_]*|[.,()]/g) || [];
    const identifierIntroducers = new Set(["FROM", "JOIN", "INTO", "UPDATE", "TABLE", "AS", "ON", "SELECT", ".", ","]);
    for (let idx = 0; idx < tokens.length; idx++) {
      const wd = tokens[idx];
      if (!/^[A-Za-z_]{4,}$/.test(wd)) continue;
      const prev = idx > 0 ? tokens[idx - 1].toUpperCase() : "";
      if (identifierIntroducers.has(prev)) continue;
      // Only flag typos for tokens at clause start (idx === 0) or written in ALL CAPS (explicit SQL keyword intent).
      const isClauseStart = idx === 0;
      const isAllCaps = wd === wd.toUpperCase();
      if (!isClauseStart && !isAllCaps) continue;
      if (!(DICTIONARIES.sqlKeywords as readonly string[]).includes(wd.toUpperCase())) {
        const closeSql = findClosestMatch(wd.toUpperCase(), DICTIONARIES.sqlKeywords, 1, false);
        if (closeSql && !/^(name|note|item|items|user|users|date|time|role|type|code|price|total|count|stock|order|orders|score|scores|value|values|table|tables|group|groups|limit|limits)$/i.test(wd)) {
          return {
            kind: "typo",
            lineNumber: lineNum,
            userSnippet: wd,
            tier1: `في السطر ${arNum(lineNum)} كتبت \`${wd}\` — الكلمة المفتاحية في SQL هي \`${closeSql.match}\`.`,
            tier2: `صحّح الكلمة المفتاحية في السطر ${arNum(lineNum)} من \`${wd}\` إلى \`${closeSql.match}\`.`,
            tier3: `في السطر ${arNum(lineNum)} استبدل \`${wd}\` بـ \`${closeSql.match}\`.`
          };
        }
      }
    }
  }
  return null;
}

function diagnoseCsharp(userCode: string): LanguageDiagnosis | null {
  const lines = normalizeLines(userCode);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\/\/.*$/, "").trim();
    const lineNum = i + 1;
    if (!line) continue;

    for (const dc of line.match(/\.\s*([A-Za-z_][A-Za-z0-9_]*)/g) || []) {
      const memberTok = dc.replace(/^\.\s*/, "");
      if (!(DICTIONARIES.csharpSymbols as readonly string[]).includes(memberTok) && memberTok.length >= 4) {
        const memberMatch = findClosestMatch(memberTok, DICTIONARIES.csharpSymbols, 1, true);
        if (memberMatch) {
          return {
            kind: "typo",
            lineNumber: lineNum,
            userSnippet: memberTok,
            tier1: `في السطر ${arNum(lineNum)} كتبت \`.${memberTok}\` — C# حساسة لحالة الحروف والاسم الصحيح هو \`${memberMatch.match}\`.`,
            tier2: `صحّح حالة الحروف والتهجئة في السطر ${arNum(lineNum)} إلى \`${memberMatch.match}\`.`,
            tier3: `استبدل \`${memberTok}\` بـ \`${memberMatch.match}\` في السطر ${arNum(lineNum)}.`
          };
        }
      }
    }

    for (const tok of line.match(/\b[A-Z][A-Za-z0-9_]*\b/g) || []) {
      if (!(DICTIONARIES.csharpSymbols as readonly string[]).includes(tok) && tok.length >= 4) {
        const cm = findClosestMatch(tok, DICTIONARIES.csharpSymbols, 1, true);
        if (cm) {
          return {
            kind: "typo",
            lineNumber: lineNum,
            userSnippet: tok,
            tier1: `في السطر ${arNum(lineNum)} كتبت \`${tok}\` — C# تنتظر \`${cm.match}\`.`,
            tier2: `راجع تهجئة وحالة الحروف في \`${tok}\` بالسطر ${arNum(lineNum)}.`,
            tier3: `استبدل \`${tok}\` بـ \`${cm.match}\` في السطر ${arNum(lineNum)}.`
          };
        }
      }
    }

    const dq = (line.replace(/\\./g, "").match(/"/g) || []).length;
    if (dq % 2 !== 0) {
      return {
        kind: "delimiter",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} فتحت نصًا بـ \`"\` ولم تغلقه.`,
        tier2: `أغلق النص بعلامة تنصيص مزدوجة \`"\` في السطر ${arNum(lineNum)}.`,
        tier3: `أضف \`"\` في نهاية النص بالسطر ${arNum(lineNum)}.`
      };
    }

    if (!/[;{}]$/.test(line) && !/^(if|else|for|foreach|while|class|using)\b/.test(line) &&
        (/\bConsole\./.test(line) || /\breturn\b/.test(line) || /\b(int|string|double|decimal|bool|char|var)\s+\w+\s*=/.test(line))) {
      return {
        kind: "delimiter",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} انتهى الأمر \`${clipSnippet(line, 40)}\` دون الفاصلة المنقوطة \`;\`.`,
        tier2: `أضف الفاصلة المنقوطة \`;\` في نهاية جملة السطر ${arNum(lineNum)}.`,
        tier3: `أضف \`;\` في نهاية السطر ${arNum(lineNum)}.`
      };
    }

    if (/\bif\s*\([^)]*?[^!=<>]=[^=][^)]*?\)/.test(line)) {
      return {
        kind: "syntax",
        lineNumber: lineNum,
        userSnippet: line,
        tier1: `في السطر ${arNum(lineNum)} استخدمت \`=\` داخل شرط \`if\` بدلًا من \`==\` للمقارنة.`,
        tier2: `استبدل \`=\` بـ \`==\` داخل شرط السطر ${arNum(lineNum)}.`,
        tier3: `غيّر \`=\` إلى \`==\` في السطر ${arNum(lineNum)}.`
      };
    }
  }
  return null;
}

export function diagnoseLanguageMistake(userCode: string, language: string): LanguageDiagnosis | null {
  const lang = normalizeLang(language);
  if (lang === "html") return diagnoseHtml(userCode);
  if (lang === "css") return diagnoseCss(userCode);
  if (lang === "js") return diagnoseJsLike(userCode, false);
  if (lang === "angular") return diagnoseJsLike(userCode, true);
  if (lang === "database") return diagnoseSql(userCode);
  if (lang === "csharp") return diagnoseCsharp(userCode);
  return null;
}

export function evaluateCode(opts: {
  language?: string;
  userCode?: string;
  beforeCode?: string;
  targetCode?: string;
  step?: { from?: string; to?: string; instruction?: string };
  tier?: number;
}): CoachEvaluation {
  const lang = normalizeLang(opts.language || "html");
  const userCode = String(opts.userCode || "");
  const beforeCode = String(opts.beforeCode || "");
  const targetCode = String(opts.targetCode || "");
  const tier = Math.max(1, Math.min(3, Number(opts.tier) || 1));

  if (!userCode.trim()) {
    return { detected: false, kind: "empty", lineNumber: 1, userSnippet: "", nextTokenPreview: "", message: "" };
  }

  const diff = analyzeLineDiff(userCode, beforeCode, targetCode);
  const earlyPred = diff.userLine && diff.expectedLine && diff.userLine !== diff.expectedLine
    ? predictNextToken(diff.userLine, diff.expectedLine, lang)
    : null;

  const langDiag = diagnoseLanguageMistake(userCode, lang);
  if (langDiag && !(earlyPred && earlyPred.isPrefix && langDiag.kind === "syntax")) {
    return {
      detected: true,
      kind: langDiag.kind,
      lineNumber: langDiag.lineNumber,
      userSnippet: langDiag.userSnippet,
      nextTokenPreview: "",
      message: tier === 1 ? langDiag.tier1 : tier === 2 ? langDiag.tier2 : langDiag.tier3
    };
  }

  if (earlyPred) {
    return {
      detected: true,
      kind: "predictive",
      lineNumber: diff.lineNumber,
      userSnippet: diff.userLine,
      nextTokenPreview: earlyPred.preview,
      message: tier === 1
        ? `في السطر ${arNum(diff.lineNumber)}: ${earlyPred.message}`
        : `في السطر ${arNum(diff.lineNumber)} بدأت جيدًا بـ \`${clipSnippet(diff.userLine, 32)}\` — ما الذي ينقص ليكتمل هذا السطر؟`
    };
  }

  if (diff.isUnchangedFromBefore && diff.expectedLine) {
    return {
      detected: true,
      kind: "unchanged",
      lineNumber: diff.lineNumber,
      userSnippet: diff.userLine,
      nextTokenPreview: "",
      message: tier === 1
        ? `السطر ${arNum(diff.lineNumber)} ما زال كما هو (\`${clipSnippet(diff.userLine, 40)}\`) — جرّب تعديله الآن.`
        : `السطر ${arNum(diff.lineNumber)} ما زال يحمل القيمة القديمة \`${clipSnippet(diff.beforeLine, 32)}\`؛ عدّله وفق المطلوب.`
    };
  }

  if (diff.expectedLine && diff.userLine !== diff.expectedLine) {
    const fromTok = opts.step?.from ? String(opts.step.from).trim() : "";
    const toTok = opts.step?.to ? String(opts.step.to).trim() : "";
    return {
      detected: true,
      kind: "diff",
      lineNumber: diff.lineNumber,
      userSnippet: diff.userLine,
      nextTokenPreview: "",
      message: tier === 1
        ? `في السطر ${arNum(diff.lineNumber)} كتبت \`${clipSnippet(diff.userLine, 42)}\`، وهو مختلف قليلًا عما تنتظره هذه الخطوة — دقّق في هذا السطر وحده.`
        : fromTok && toTok
          ? `قارن السطر ${arNum(diff.lineNumber)} بالخطوة: هل استبدلت \`${clipSnippet(fromTok, 28)}\` بالقيمة المطلوبة دون تغيير بقية السطر؟`
          : `في السطر ${arNum(diff.lineNumber)} كتبنا \`${clipSnippet(diff.userLine, 36)}\` — تحقّق من مطابقته لشكل المطلوب.`
    };
  }

  return { detected: false, kind: "none", lineNumber: diff.lineNumber, userSnippet: diff.userLine, nextTokenPreview: "", message: "" };
}
