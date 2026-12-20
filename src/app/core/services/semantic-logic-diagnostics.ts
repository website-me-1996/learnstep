// Deep semantic logic diagnostics for JavaScript, SQL, C#, Angular, CSS, and HTML.
// Deterministic, zero-hallucination, bilingual (Arabic/Egyptian + English).

export interface SemanticLogicDiagnosis {
  ruleId: string;
  lineNumber: number;
  snippet: string;
  tier1: readonly [string, string];
  tier2: readonly [string, string];
  visual: readonly [string, string];
  steps: readonly [string, string];
  analogy: readonly [string, string];
}

function arNum(n: number): string {
  const digits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  return String(n).replace(/\d/g, d => digits[+d]);
}

function clip(s: string, max = 52): string {
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
}

function stripStringsAndComments(code: string, sql = false): string {
  if (sql) {
    return code
      .replace(/--[^\n]*/g, "")
      .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "))
      .replace(/'(?:''|[^'])*'/g, "''");
  }
  return code
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "))
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/`(?:\\.|[^`\\])*`/g, "``");
}

function lineOfOffset(code: string, offset: number): number {
  if (offset <= 0) return 1;
  return code.slice(0, offset).split(/\r?\n/).length;
}

function lineText(code: string, lineNumber: number): string {
  const lines = code.split(/\r?\n/);
  return clip(lines[Math.max(0, lineNumber - 1)] || "", 52);
}

function extractBalancedBlock(code: string, openBraceIdx: number): { body: string; endIndex: number } | null {
  if (openBraceIdx < 0 || openBraceIdx >= code.length || code[openBraceIdx] !== "{") return null;
  let depth = 0;
  for (let i = openBraceIdx; i < code.length; i++) {
    const ch = code[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return { body: code.slice(openBraceIdx + 1, i), endIndex: i };
      }
    }
  }
  return null;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripParamDefaults(params: string): string {
  let out = "";
  let depth = 0;
  let inDefault = false;
  for (let i = 0; i < params.length; i++) {
    const ch = params[i];
    if (ch === "(" || ch === "[" || ch === "{") {
      depth++;
      if (!inDefault) out += ch;
    } else if (ch === ")" || ch === "]" || ch === "}") {
      depth = Math.max(0, depth - 1);
      if (!inDefault) out += ch;
    } else if (ch === "=" && depth === 0 && params[i + 1] !== "=") {
      inDefault = true;
    } else if (ch === "," && depth === 0) {
      inDefault = false;
      out += ch;
    } else if (!inDefault) {
      out += ch;
    }
  }
  return out;
}

function headerBindsName(beforeBrace: string, varName: string): boolean {
  const nameRe = new RegExp(`\\b${escapeRe(varName)}\\b`);
  const trimmed = beforeBrace.trimEnd();
  // Single-param arrow: `title => {`
  const singleArrow = /([a-zA-Z_$][\w$]*)\s*=>\s*$/.exec(trimmed);
  if (singleArrow) return singleArrow[1] === varName;
  // Parenthesized function / method / arrow params ending right before `{` or `=> {`
  const parenTail = /(?:=>\s*)?$/.exec(trimmed);
  if (!parenTail) return false;
  const endPos = trimmed.length - parenTail[0].length;
  if (endPos <= 0 || trimmed[endPos - 1] !== ")") return false;
  let depth = 0;
  let openIdx = -1;
  for (let i = endPos - 1; i >= 0; i--) {
    if (trimmed[i] === ")") depth++;
    else if (trimmed[i] === "(") {
      depth--;
      if (depth === 0) {
        openIdx = i;
        break;
      }
    }
  }
  if (openIdx < 0) return false;
  const beforeParen = trimmed.slice(0, openIdx).trimEnd();
  const isArrow = /=>\s*$/.test(trimmed);
  const isFuncOrCatch = /\bfunction(?:\s*\*|\s+[a-zA-Z_$][\w$]*)?\s*$/.test(beforeParen) || /\bcatch\s*$/.test(beforeParen);
  const isControl = /\b(?:if|for|while|switch|with)\s*$/.test(beforeParen);
  const isMethod =
    !isControl &&
    /(?:^|[{,;\n]\s*|\b(?:async|static|get|set|public|private|protected|readonly|override)\s+|\*\s*)(?:[a-zA-Z_$][\w$]*)\s*$/.test(beforeParen);
  if (!isArrow && ((!isFuncOrCatch && !isMethod) || isControl)) return false;
  const params = stripParamDefaults(trimmed.slice(openIdx + 1, endPos - 1));
  return nameRe.test(params);
}

function hasDirectBindingInBlock(body: string, varName: string): boolean {
  const nameRe = new RegExp(`\\b${escapeRe(varName)}\\b`);
  // Mask nested `{ ... }` so declarations in deeper blocks only shadow those deeper blocks.
  let top = "";
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "{") {
      depth++;
      top += " ";
    } else if (ch === "}") {
      depth = Math.max(0, depth - 1);
      top += " ";
    } else if (depth === 0) {
      top += ch;
    } else {
      top += ch === "\n" ? "\n" : " ";
    }
  }
  const declRe = /\b(?:let|const|var|function|class)\s+([^;=\n]+)/g;
  let m: RegExpExecArray | null;
  while ((m = declRe.exec(top))) {
    if (nameRe.test(m[1])) return true;
  }
  return false;
}

function findConstReassignment(clean: string, constDeclStart: number, afterEqIdx: number, varName: string): number {
  let declDepth = 0;
  for (let i = 0; i < constDeclStart; i++) {
    if (clean[i] === "{") declDepth++;
    else if (clean[i] === "}") declDepth = Math.max(0, declDepth - 1);
  }
  // Skip past the initializer expression at declDepth.
  let i = afterEqIdx;
  let parenDepth = 0;
  let braceDepth = 0;
  while (i < clean.length) {
    const ch = clean[i];
    if (ch === "(" || ch === "[") parenDepth++;
    else if (ch === ")" || ch === "]") parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === "{") braceDepth++;
    else if (ch === "}") {
      if (braceDepth === 0 && parenDepth === 0) break;
      braceDepth = Math.max(0, braceDepth - 1);
    } else if (parenDepth === 0 && braceDepth === 0 && (ch === ";" || ch === "\n")) {
      i++;
      break;
    }
    i++;
  }

  const esc = escapeRe(varName);
  const assignHereRe = new RegExp(`^${esc}\\s*(?:=(?!=)|\\+=|-=|\\*=|\\/=|%=|\\+\\+|--)`);
  const prefixHereRe = new RegExp(`^(?:\\+\\+|--)\\s*${esc}\\b`);
  let depth = declDepth;
  while (i < clean.length) {
    const ch = clean[i];
    if (ch === "{") {
      const before = clean.slice(Math.max(0, i - 160), i);
      const block = extractBalancedBlock(clean, i);
      if (block && (headerBindsName(before, varName) || hasDirectBindingInBlock(block.body, varName))) {
        i = block.endIndex + 1;
        continue;
      }
      depth++;
      i++;
      continue;
    }
    if (ch === "}") {
      depth--;
      if (depth < declDepth) return -1;
      i++;
      continue;
    }
    const prevNonSpace = (() => {
      for (let k = i - 1; k >= 0; k--) {
        if (!/\s/.test(clean[k])) return clean[k];
      }
      return "";
    })();
    const prevChar = i > 0 ? clean[i - 1] : "";
    const atIdentBoundary = !/[\w$]/.test(prevChar);
    if (atIdentBoundary && prevNonSpace !== ".") {
      const slice = clean.slice(i, i + varName.length + 12);
      const prefix = prefixHereRe.exec(slice);
      if (prefix) {
        return i + prefix[0].indexOf(varName);
      }
      if (assignHereRe.test(slice)) {
        // Ensure not inside a parameter list / destructuring default or member access.
        const beforeWord = clean.slice(Math.max(0, i - 16), i);
        if (!/\b(?:let|const|var)\s+$/.test(beforeWord)) {
          return i;
        }
      }
    }
    i++;
  }
  return -1;
}

function diagnoseJsLogic(userCode: string, targetCode: string): SemanticLogicDiagnosis | null {
  const clean = stripStringsAndComments(userCode, false);
  const cleanTarget = stripStringsAndComments(targetCode, false);

  // 1. Off-by-one array length: i <= arr.length
  const lenLe = /\bfor\s*\([^;]*;\s*([a-zA-Z_$][\w$]*)\s*<=\s*([a-zA-Z_$][\w$]*)\.length\b/.exec(clean);
  if (lenLe) {
    const ln = lineOfOffset(clean, lenLe.index);
    const [, idxVar, arrName] = lenLe;
    return {
      ruleId: "js-off-by-one-length",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `خطأ حدود في السطر ${arNum(ln)}: كتبت \`${idxVar} <= ${arrName}.length\` — آخر فهرس حقيقي في المصفوفة هو \`length - 1\`، فآخر دورة هتقرأ \`undefined\`.`,
        `Off-by-one bound on line ${ln}: \`${idxVar} <= ${arrName}.length\` steps past the last valid index (\`length - 1\`) and reads \`undefined\`.`
      ],
      tier2: [
        `بدّل \`<=\` إلى \`<\` في شرط الحلقة بالسطر ${arNum(ln)} علشان تقف قبل \`${arrName}.length\` مباشرة.`,
        `Change \`<=\` to \`<\` on line ${ln} so the loop stops right before \`${arrName}.length\`.`
      ],
      visual: [
        `فهارس المصفوفة: 0 .. (length - 1)  |  عند length = undefined ❌`,
        `Valid indices: 0 .. (length - 1)  |  at length = undefined ❌`
      ],
      steps: [
        `يا كمبيوتر: لو المصفوفة فيها 3 عناصر (فهارس 0 و 1 و 2)، مع \`<=\` هتدخل دورة رابعة عند فهرس 3 وتطلع \`undefined\`.`,
        `Step-by-step: for a 3-item array (indices 0, 1, 2), \`<=\` runs a 4th pass at index 3 and yields \`undefined\`.`
      ],
      analogy: [
        `تخيّل 3 كراسي مترقّمين 0 و 1 و 2؛ لو طلبت تقعد على الكرسي رقم 3 مش هتلاقي كرسي!`,
        `Think of 3 seats numbered 0, 1, 2 — asking for seat #3 goes past the last seat!`
      ]
    };
  }

  // 2. Wrong loop update direction (infinite loop): i = 0; i < N; i--  or i = N; i > 0; i++
  const badDir = /\bfor\s*\(\s*(?:let|var)?\s*([a-zA-Z_$][\w$]*)\s*=\s*(\d+)\s*;\s*\1\s*(<=?)\s*[^;]+;\s*\1\s*--\s*\)/.exec(clean)
    || /\bfor\s*\(\s*(?:let|var)?\s*([a-zA-Z_$][\w$]*)\s*=\s*(\d+)\s*;\s*\1\s*(>=?)\s*[^;]+;\s*\1\s*\+\+\s*\)/.exec(clean);
  if (badDir) {
    const ln = lineOfOffset(clean, badDir.index);
    const v = badDir[1];
    return {
      ruleId: "js-wrong-loop-direction",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `اتجاه العدّاد معكوس في السطر ${arNum(ln)}: العدّاد \`${v}\` بيبعد عن شرط التوقف بدل ما يقرّب منه، فالحلقة مش هتقف!`,
        `Reversed counter direction on line ${ln}: \`${v}\` moves away from the stop condition instead of toward it, risking an infinite loop.`
      ],
      tier2: [
        `راجع تحديث \`${v}\` في آخر رأس الحلقة بالسطر ${arNum(ln)} (\`++\` للزيادة أم \`--\` للنقصان).`,
        `Check the update of \`${v}\` in the loop header on line ${ln} (\`++\` vs \`--\`).`
      ],
      visual: [
        `البداية ← تحديث العدّاد ← شرط التوقف (لازم يقرّب منه كل دورة)`,
        `Start → counter update → stop bound (must approach it each pass)`
      ],
      steps: [
        `يا كمبيوتر: تتبّع أول 3 قيم لـ \`${v}\` — هل بتقرّب من الحد المطلوب ولا بتبعد عنه؟`,
        `Step-by-step: trace the first 3 values of \`${v}\` — are they moving toward the bound or away from it?`
      ],
      analogy: [
        `زي أسانسير عايز يطلع للدور الخامس بس كل ضغطة بينزله دور لتحت!`,
        `Like an elevator trying to reach floor 5 while moving down one floor on every step!`
      ]
    };
  }

  // 3. Calling .length() as a function instead of .length property
  const lenCall = /\.\s*length\s*\(\s*\)/.exec(clean);
  if (lenCall) {
    const ln = lineOfOffset(clean, lenCall.index);
    return {
      ruleId: "js-length-as-function",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} كتبت \`.length()\` بقوسين — في JavaScript \`length\` خاصية مش دالة، فتُكتب بدون \`()\`.`,
        `On line ${ln}, \`.length()\` is called like a function — in JavaScript \`length\` is a property, written without \`()\`.`
      ],
      tier2: [
        `احذف القوسين \`()\` بعد \`length\` في السطر ${arNum(ln)}.`,
        `Remove the parentheses \`()\` after \`length\` on line ${ln}.`
      ],
      visual: [
        `arr.length ✅ (خاصية)  |  arr.length() ❌ (استدعاء دالة)`,
        `arr.length ✅ (property)  |  arr.length() ❌ (function call)`
      ],
      steps: [
        `يا كمبيوتر: \`length\` رقم جاهز محفوظ على المصفوفة أو النص، ومش محتاج أقواس استدعاء.`,
        `Step-by-step: \`length\` is a stored number on the array/string, not a callable method.`
      ],
      analogy: [
        `زي بطاقة عليها عدد الطلاب مكتوب جاهز — بتقرأه مباشرة من غير ما تشغّل آلة حاسبة.`,
        `Like reading a count printed on a label — you read it directly without calling a function.`
      ]
    };
  }

  // 4. Reassigning a const variable (lexical scope aware: ignores shadowed params/locals)
  const constDeclRe = /\bconst\s+([a-zA-Z_$][\w$]*)\s*=/g;
  let constDecl: RegExpExecArray | null;
  while ((constDecl = constDeclRe.exec(clean))) {
    const varName = constDecl[1];
    const hitOffset = findConstReassignment(clean, constDecl.index, constDecl.index + constDecl[0].length, varName);
    if (hitOffset >= 0) {
      const ln = lineOfOffset(clean, hitOffset);
      return {
        ruleId: "js-const-reassign",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} بتحاول تغيّر قيمة \`${varName}\` رغم إنك عرّفته بـ \`const\` — استخدم \`let\` لو القيمة هتتغيّر.`,
          `On line ${ln}, you are reassigning \`${varName}\`, which was declared with \`const\` — use \`let\` when a value changes.`
        ],
        tier2: [
          `غيّر تعريف \`const ${varName}\` إلى \`let ${varName}\` علشان تقدر تحدّث قيمته في السطر ${arNum(ln)}.`,
          `Change \`const ${varName}\` to \`let ${varName}\` so it can be updated on line ${ln}.`
        ],
        visual: [
          `const (قيمة ثابتة لا تتغيّر)  ↔  let (قيمة قابلة للتحديث)`,
          `const (fixed binding)  ↔  let (reassignable binding)`
        ],
        steps: [
          `يا كمبيوتر: أول ما تكتب \`const\` بقفل المتغير على قيمته الأولى؛ أي محاولة تعديل بعدها بترمي TypeError.`,
          `Step-by-step: \`const\` locks the binding to its initial value; reassigning later throws a TypeError.`
        ],
        analogy: [
          `\`const\` زي صندوق متبرشم بقيمته، أما \`let\` زي سبورة تقدر تمسح وتكتب عليها قيمة جديدة.`,
          `\`const\` is a sealed box; \`let\` is a whiteboard you can erase and update.`
        ]
      };
    }
  }

  // 5. Array .map() / .filter() block callback missing return (balanced braces)
  const cbStartRe = /\.(map|filter)\s*\(\s*(?:\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>\s*\{/g;
  let cbMatch: RegExpExecArray | null;
  while ((cbMatch = cbStartRe.exec(clean))) {
    const braceIdx = cbMatch.index + cbMatch[0].length - 1;
    const block = extractBalancedBlock(clean, braceIdx);
    if (block && !/\breturn\b/.test(block.body)) {
      const ln = lineOfOffset(clean, cbMatch.index);
      const method = cbMatch[1];
      return {
        ruleId: "js-callback-missing-return",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} فتحت أقواس \`{ ... }\` داخل \`.${method}()\` بدون \`return\` — فكل عنصر بيرجع \`undefined\`!`,
          `On line ${ln}, your \`.${method}()\` callback uses braces \`{ ... }\` without \`return\`, so every item evaluates to \`undefined\`.`
        ],
        tier2: [
          `أضف \`return\` قبل التعبير داخل \`{ ... }\` أو احذف الأقواس \`{ }\` ليكون الإرجاع تلقائيًا.`,
          `Add \`return\` inside \`{ ... }\` on line ${ln}, or drop the braces for an implicit arrow return.`
        ],
        visual: [
          `x => x * 2 ✅ (إرجاع تلقائي)  |  x => { return x * 2; } ✅  |  x => { x * 2 } ❌`,
          `x => x * 2 ✅ (implicit return)  |  x => { return x * 2; } ✅  |  x => { x * 2 } ❌`
        ],
        steps: [
          `يا كمبيوتر: لما أشوف \`{ }\` بعد \`=>\` بعتبرها جسم دالة كامل ومستني كلمة \`return\` علشان أعرف النتيجة.`,
          `Step-by-step: braces after \`=>\` start a function block, which returns \`undefined\` unless \`return\` is written.`
        ],
        analogy: [
          `زي عامل فرز في مصنع بيفحص المنتج بس ما بيقولش "مقبول" أو "مرفوض" — فالصندوق بيفضل فاضي!`,
          `Like a factory inspector checking each item without saying keep/reject — nothing reaches the output!`
        ]
      };
    }
  }

  // 6. Accumulator overwritten inside a loop: sum = item instead of sum += item (balanced braces)
  const accDeclRe = /\b(?:let|var)\s+(sum|total|count|acc|result)\s*=\s*0\b/g;
  let accDecl: RegExpExecArray | null;
  while ((accDecl = accDeclRe.exec(clean))) {
    const accName = accDecl[1];
    const loopStartRe = /\b(?:for|while)\s*\([^)]*\)\s*\{/g;
    let loopMatch: RegExpExecArray | null;
    while ((loopMatch = loopStartRe.exec(clean))) {
      const braceIdx = loopMatch.index + loopMatch[0].length - 1;
      const block = extractBalancedBlock(clean, braceIdx);
      if (!block) continue;
      const overwriteRe = new RegExp(`(?<!\\.)(?<!\\b(?:let|const|var)\\s+)\\b${escapeRe(accName)}\\s*=(?!=)\\s*([^;\\n]+)`);
      const ow = overwriteRe.exec(block.body);
      if (ow && !new RegExp(`\\b${escapeRe(accName)}\\b`).test(ow[1])) {
        const ln = lineOfOffset(clean, braceIdx + 1 + ow.index);
        return {
          ruleId: "js-accumulator-overwrite",
          lineNumber: ln,
          snippet: lineText(userCode, ln),
          tier1: [
            `في السطر ${arNum(ln)} كتبت \`${accName} = ...\` داخل الحلقة — ده بيمسح المجموع السابق ويستبدله بدل ما يجمع عليه!`,
            `On line ${ln}, \`${accName} = ...\` inside the loop overwrites the previous total instead of accumulating it.`
          ],
          tier2: [
            `استخدم \`${accName} += ...\` (أو \`${accName} = ${accName} + ...\`) في السطر ${arNum(ln)} علشان تحتفظ بكل اللي اتجمع قبل كده.`,
            `Use \`${accName} += ...\` (or \`${accName} = ${accName} + ...\`) on line ${ln} to keep the running total.`
          ],
          visual: [
            `قبل الدورة (${accName}) + القيمة الجديدة ← ${accName} الجديد (+=)`,
            `Previous (${accName}) + new item → updated ${accName} (+=)`
          ],
          steps: [
            `يا كمبيوتر: في الدورة 1 \`${accName}\` بياخد القيمة الأولى، وفي الدورة 2 علامة \`=\` لوحدها بتمسحها وتكتب التانية بس!`,
            `Step-by-step: on pass 1 \`${accName}\` holds item 1; on pass 2 plain \`=\` erases it and keeps only item 2!`
          ],
          analogy: [
            `زي حصالة فلوس — مع \`+=\` بتزود الفلوس جواها، لكن مع \`=\` لوحدها بترمِي كل اللي فيها وتحط آخر جنيه بس!`,
            `Like a piggy bank: \`+=\` adds new coins inside, while plain \`=\` empties it and keeps only the last coin!`
          ]
        };
      }
    }
  }

  // 7. Function uses console.log instead of return when target expects return (per-function balanced body)
  if (/\breturn\b/.test(cleanTarget)) {
    const fnStartRe = /\bfunction\b[^{]*\{/g;
    let fnMatch: RegExpExecArray | null;
    while ((fnMatch = fnStartRe.exec(clean))) {
      const braceIdx = fnMatch.index + fnMatch[0].length - 1;
      const block = extractBalancedBlock(clean, braceIdx);
      if (!block) continue;
      if (/\bconsole\.log\b/.test(block.body) && !/\breturn\b/.test(block.body)) {
        // Avoid flagging unrelated helper loggers when another function in the snippet already returns.
        if (/\breturn\b/.test(clean)) continue;
        const logIdx = block.body.search(/\bconsole\.log\b/);
        const ln = lineOfOffset(clean, braceIdx + 1 + logIdx);
        return {
          ruleId: "js-log-instead-of-return",
          lineNumber: ln,
          snippet: lineText(userCode, ln),
          tier1: [
            `في السطر ${arNum(ln)} طبعت النتيجة بـ \`console.log\` لكن الدالة ما فيهاش \`return\` — فالمستدعي هيستلم \`undefined\`.`,
            `On line ${ln}, the function calls \`console.log\` instead of \`return\`, so the caller receives \`undefined\`.`
          ],
          tier2: [
            `الدالة المطلوبة لازم تُرجع القيمة باستخدام \`return\` بدل الاكتفاء بطباعتها على الشاشة.`,
            `Use \`return\` to send the computed value back to the caller rather than only printing it.`
          ],
          visual: [
            `console.log (عرض على الشاشة فقط)  ↔  return (إرجاع القيمة للمستدعي)`,
            `console.log (display only)  ↔  return (hands value back to caller)`
          ],
          steps: [
            `يا كمبيوتر: \`console.log\` بيطبع الرقم للعين بس ما بيسلّموش للكود اللي نادى الدالة؛ \`return\` هو اللي بيسلّم القيمة.`,
            `Step-by-step: \`console.log\` prints to the console without passing data back; \`return\` delivers the value to the caller.`
          ],
          analogy: [
            `الفرق بين إنك تقول لحد الرقم بصوت عالي (\`console.log\`) وبين إنك تديله الورقة في إيده يستخدمها (\`return\`).`,
            `Saying a number out loud (\`console.log\`) vs handing over the written result so another step can use it (\`return\`).`
          ]
        };
      }
    }
  }

  // 8. Off-by-one numeric bound vs target (< vs <=)
  const uBound = /\bfor\s*\([^;]*;\s*[a-zA-Z_$][\w$]*\s*(<=|<)\s*(\d+)\s*;/.exec(clean);
  const tBound = /\bfor\s*\([^;]*;\s*[a-zA-Z_$][\w$]*\s*(<=|<)\s*(\d+)\s*;/.exec(cleanTarget);
  if (uBound && tBound && uBound[2] === tBound[2] && uBound[1] !== tBound[1]) {
    const ln = lineOfOffset(clean, uBound.index);
    return {
      ruleId: "js-off-by-one-bound",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `فرق دورة واحدة في السطر ${arNum(ln)}: استخدمت \`${uBound[1]} ${uBound[2]}\` — راجع هل الرقم \`${uBound[2]}\` نفسه المفروض يدخل معانا ولا نقف قبله.`,
        `Off-by-one loop condition on line ${ln}: you wrote \`${uBound[1]} ${uBound[2]}\` — check whether \`${uBound[2]}\` should be included or excluded.`
      ],
      tier2: [
        `قارن بين \`<\` (يقف قبل ${uBound[2]}) و\`<=\` (يشمل ${uBound[2]} نفسه) في السطر ${arNum(ln)}.`,
        `Compare \`<\` (stops before ${uBound[2]}) vs \`<=\` (includes ${uBound[2]}) on line ${ln}.`
      ],
      visual: [
        `< ${uBound[2]} ← يتوقف عند ${Number(uBound[2]) - 1}  |  <= ${uBound[2]} ← يشمل ${uBound[2]}`,
        `< ${uBound[2]} → stops at ${Number(uBound[2]) - 1}  |  <= ${uBound[2]} → includes ${uBound[2]}`
      ],
      steps: [
        `يا كمبيوتر: جرّب قيمة العدّاد لما توصل لـ \`${uBound[2]}\` بالظبط — هل الشرط \`${uBound[1]} ${uBound[2]}\` هيطلع true ولا false؟`,
        `Step-by-step: test the exact moment the counter hits \`${uBound[2]}\` — does \`${uBound[1]} ${uBound[2]}\` stay true or stop?`
      ],
      analogy: [
        `"قبل الساعة 3" (\`< 3\`) معناها 3 مش معانا، أما "لحد الساعة 3 شاملة" (\`<= 3\`) فـ 3 معانا.`,
        `"Before 3" (\`< 3\`) excludes 3, while "up to and including 3" (\`<= 3\`) runs one extra time at 3.`
      ]
    };
  }

  // 9. while loop whose condition variable is never updated inside body (balanced braces)
  const whileStartRe = /\bwhile\s*\(\s*([a-zA-Z_$][\w$]*)\s*(?:<|<=|>|>=|!=|!==)\s*[^)]+\)\s*\{/g;
  let whileMatch: RegExpExecArray | null;
  while ((whileMatch = whileStartRe.exec(clean))) {
    const condVar = whileMatch[1];
    const braceIdx = whileMatch.index + whileMatch[0].length - 1;
    const block = extractBalancedBlock(clean, braceIdx);
    if (!block) continue;
    const esc = escapeRe(condVar);
    const mutates = new RegExp(`\\b${esc}\\s*(?:\\+\\+|--|=|\\+=|-=|\\*=|/=)|(?:\\+\\+|--)\\s*${esc}\\b`).test(block.body);
    if (!mutates) {
      const ln = lineOfOffset(clean, whileMatch.index);
      return {
        ruleId: "js-while-no-update",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} حلقة \`while\` بتفحص \`${condVar}\` لكن قيمته ما بتتغيّرش جوا الحلقة — فالحلقة مش هتتوقف!`,
          `On line ${ln}, the \`while\` loop checks \`${condVar}\` but never updates it inside the loop body, causing an infinite loop.`
        ],
        tier2: [
          `أضف سطر تحديث لـ \`${condVar}\` داخل جسم \`while\` علشان الشرط يصبح false في النهاية.`,
          `Update \`${condVar}\` inside the \`while\` body so the condition eventually becomes false.`
        ],
        visual: [
          `while (${condVar} ...) → تنفيذ الجسم → تحديث ${condVar} ← العودة للشرط`,
          `while (${condVar} ...) → run body → update ${condVar} → re-check`
        ],
        steps: [
          `يا كمبيوتر: في كل دورة قيمة \`${condVar}\` زي ما هي، فالشرط يفضل true للأبد.`,
          `Step-by-step: on every pass \`${condVar}\` stays unchanged, so the loop condition stays true forever.`
        ],
        analogy: [
          `زي عدّاد خطوات لو مش بتزوده خطوة بعد كل مشي هتفضل واقف عند نفس الرقم للأبد.`,
          `Like counting laps without incrementing the counter — you would never reach the finish!`
        ]
      };
    }
  }

  return null;
}

function stripSqlSubqueries(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    if (sql[i] === "(") {
      let depth = 1;
      let j = i + 1;
      while (j < sql.length && depth > 0) {
        if (sql[j] === "(") depth++;
        else if (sql[j] === ")") depth--;
        j++;
      }
      const inner = sql.slice(i + 1, j - 1);
      if (/^\s*SELECT\b/i.test(inner)) {
        out += sql.slice(i, j).replace(/[^\n]/g, " ");
      } else {
        out += "(" + stripSqlSubqueries(inner) + (depth === 0 ? ")" : "");
      }
      i = j;
    } else {
      out += sql[i];
      i++;
    }
  }
  return out;
}

function extractOrderByClause(sql: string): string {
  const m = /\bORDER\s+BY\b([\s\S]*?)(?:\bLIMIT\b|\bOFFSET\b|\bFETCH\b|;|$)/i.exec(sql);
  return m ? m[1] : "";
}

function diagnoseSqlLogic(userCode: string, targetCode: string): SemanticLogicDiagnosis | null {
  const clean = stripStringsAndComments(userCode, true);
  const cleanTarget = stripStringsAndComments(targetCode, true);
  const topLevelClean = stripSqlSubqueries(clean);
  const topLevelTarget = stripSqlSubqueries(cleanTarget);

  // 1. Aggregate function inside WHERE clause (at the same query level, ignoring subqueries)
  const whereAgg = /\bWHERE\b([\s\S]*?)(?:\bGROUP\s+BY\b|\bORDER\s+BY\b|\bLIMIT\b|;|$)/i.exec(topLevelClean);
  if (whereAgg && /\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(whereAgg[1])) {
    const ln = lineOfOffset(topLevelClean, whereAgg.index);
    return {
      ruleId: "sql-agg-in-where",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `خطأ منطقي في السطر ${arNum(ln)}: استخدمت دالة تجميع (\`COUNT/SUM/AVG\`) داخل \`WHERE\` — \`WHERE\` بتفلتر الصفوف قبل التجميع، أما تصفية المجموعات فبتكون بـ \`HAVING\`.`,
        `Logic error on line ${ln}: aggregate functions (\`COUNT/SUM/AVG\`) cannot be used inside \`WHERE\`; filter grouped aggregates with \`HAVING\` after \`GROUP BY\`.`
      ],
      tier2: [
        `انقل شرط دالة التجميع من \`WHERE\` إلى عبارة \`HAVING\` بعد \`GROUP BY\`.`,
        `Move the aggregate condition from \`WHERE\` into a \`HAVING\` clause after \`GROUP BY\`.`
      ],
      visual: [
        `FROM ← WHERE (صفوف) ← GROUP BY (تجميع) ← HAVING (مجموعات)`,
        `FROM → WHERE (rows) → GROUP BY (groups) → HAVING (aggregates)`
      ],
      steps: [
        `يا كمبيوتر: قاعدة البيانات بتنفّذ \`WHERE\` قبل ما تجمع الصفوف أصلًا، فعند \`WHERE\` لسه ما حسبتش \`COUNT\` أو \`SUM\`!`,
        `Step-by-step: SQL evaluates \`WHERE\` before grouping rows, so aggregate totals do not exist yet at \`WHERE\`.`
      ],
      analogy: [
        `\`WHERE\` بتختار الطلاب قبل ما تقسّمهم فصول، أما \`HAVING\` بتختار الفصول بعد ما تعدّ طلاب كل فصل.`,
        `\`WHERE\` filters individual students before forming classrooms; \`HAVING\` filters classrooms after counting students in each.`
      ]
    };
  }

  // 2. LIMIT placed before ORDER BY (scoped to the same query level, ignoring subqueries)
  const limitIdx = topLevelClean.search(/\bLIMIT\b/i);
  const orderIdx = topLevelClean.search(/\bORDER\s+BY\b/i);
  if (limitIdx >= 0 && orderIdx > limitIdx) {
    const ln = lineOfOffset(topLevelClean, limitIdx);
    return {
      ruleId: "sql-limit-before-order",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `ترتيب العبارات معكوس في السطر ${arNum(ln)}: كتبت \`LIMIT\` قبل \`ORDER BY\` — في SQL لازم نرتّب بـ \`ORDER BY\` الأول وبعدين نقص العدد بـ \`LIMIT\`.`,
        `Clause order error on line ${ln}: \`LIMIT\` appears before \`ORDER BY\` — SQL requires \`ORDER BY\` first, then \`LIMIT\`.`
      ],
      tier2: [
        `انقل \`LIMIT\` لتأتي بعد \`ORDER BY ...\` في نهاية الاستعلام.`,
        `Place \`LIMIT\` after \`ORDER BY ...\` at the end of the query.`
      ],
      visual: [
        `SELECT ← FROM ← WHERE ← ORDER BY ← LIMIT`,
        `SELECT → FROM → WHERE → ORDER BY → LIMIT`
      ],
      steps: [
        `يا كمبيوتر: أولًا رتّب الصفوف كلها بـ \`ORDER BY\`، وبعدها خد أول N صفوف بـ \`LIMIT\`.`,
        `Step-by-step: first sort all rows with \`ORDER BY\`, then take the top N rows with \`LIMIT\`.`
      ],
      analogy: [
        `لازم ترتّب المتسابقين من الأول للأخير الأول، وبعدين تاخد أول 3 فائزين!`,
        `You must rank the runners from fastest to slowest first, then pick the top 3 winners!`
      ]
    };
  }

  // 3. JOIN missing ON/USING condition (excluding CROSS JOIN / NATURAL JOIN, scoped to top level)
  const joinMatch = /\b(?:(INNER|LEFT|RIGHT|FULL)\s+(?:OUTER\s+)?)?JOIN\s+([A-Za-z_][\w]*)/i.exec(topLevelClean);
  if (joinMatch && !/\b(?:CROSS|NATURAL)\s+JOIN\b/i.test(topLevelClean) && !/\b(?:ON|USING)\b/i.test(topLevelClean.slice(joinMatch.index))) {
    const ln = lineOfOffset(topLevelClean, joinMatch.index);
    return {
      ruleId: "sql-join-missing-on",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} ربطت جدول \`${joinMatch[2]}\` بـ \`JOIN\` بدون شرط \`ON\` — ده هيضرب كل صفوف الجدولين في بعض (حاصل ديكارتي)!`,
        `On line ${ln}, \`JOIN ${joinMatch[2]}\` has no \`ON\` condition — without \`ON\`, every row pairs with every row (Cartesian product).`
      ],
      tier2: [
        `أضف عبارة \`ON\` توضح أي عمود في الجدول الأول يساوي أي عمود في \`${joinMatch[2]}\`.`,
        `Add an \`ON\` clause specifying which key column matches between the two tables.`
      ],
      visual: [
        `TableA JOIN TableB ON TableA.KeyID = TableB.KeyID`,
        `TableA JOIN TableB ON TableA.KeyID = TableB.KeyID`
      ],
      steps: [
        `يا كمبيوتر: من غير \`ON\` مش هعرف أي صف يخص أي صف، فهطلع كل التوليفات الممكنة!`,
        `Step-by-step: without \`ON\`, SQL does not know which rows belong together and returns all combinations.`
      ],
      analogy: [
        `زي جدول طلاب وجدول أقسام من غير رقم القسم اللي يربط كل طالب بقسمه — كل طالب هيتكتب تحت كل الأقسام!`,
        `Like pairing students with departments without matching their department ID — every student gets paired with every department!`
      ]
    };
  }

  // 4. Self-matching ON condition: TableA.Col = TableA.Col
  const sameOn = /\bON\s+([A-Za-z_][\w]*\.[A-Za-z_][\w]*)\s*=\s*\1\b/i.exec(clean);
  if (sameOn) {
    const ln = lineOfOffset(clean, sameOn.index);
    return {
      ruleId: "sql-self-same-on",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} كتبت \`ON ${sameOn[1]} = ${sameOn[1]}\` — قارنت نفس العمود بنفسه في نفس الجدول بدل ما تربطه بالجدول التاني!`,
        `On line ${ln}, \`ON ${sameOn[1]} = ${sameOn[1]}\` compares a column to itself instead of linking the two joined tables.`
      ],
      tier2: [
        `غيّر أحد طرفي \`=\` في شرط \`ON\` بالسطر ${arNum(ln)} ليشير إلى الجدول المقابل.`,
        `Update one side of \`=\` in the \`ON\` clause on line ${ln} to reference the other table.`
      ],
      visual: [
        `الجدول الأول.المفتاح = الجدول الثاني.المفتاح ✅`,
        `FirstTable.Key = SecondTable.Key ✅`
      ],
      steps: [
        `يا كمبيوتر: مقارنة العمود بنفسه دايمًا بتطلع true لكل صف غير فارغ، فما ربطتش الجدولين ببعض!`,
        `Step-by-step: comparing a column to itself is always true for non-null values and never links the second table.`
      ],
      analogy: [
        `زي ما تقارن رقم بطاقتك بنفس رقم بطاقتك بدل ما تقارنه بالسجل في الجهة التانية.`,
        `Like matching your own ID card against itself instead of matching it against the registry.`
      ]
    };
  }

  // 5. SELECT non-aggregated column + aggregate without GROUP BY (top-level query only)
  const selAgg = /\bSELECT\s+([\s\S]*?)\bFROM\b/i.exec(topLevelClean);
  if (selAgg && /\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(selAgg[1]) && !/\bGROUP\s+BY\b/i.test(topLevelClean) && !/\bOVER\s*\(/i.test(selAgg[1])) {
    const parts = selAgg[1].split(",").map(p => p.trim()).filter(Boolean);
    const hasPlainCol = parts.some(p => !/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(p) && /^[A-Za-z_][\w.]*(?:\s+AS\s+[A-Za-z_]\w*)?$/i.test(p));
    if (hasPlainCol) {
      const ln = lineOfOffset(topLevelClean, selAgg.index);
      return {
        ruleId: "sql-missing-group-by",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} طلبت عمودًا عاديًا مع دالة تجميع (\`COUNT/SUM/AVG\`) بدون \`GROUP BY\` — لازم تجمّع الصفوف حسب هذا العمود.`,
          `On line ${ln}, you selected a regular column alongside an aggregate (\`COUNT/SUM/AVG\`) without \`GROUP BY\`.`
        ],
        tier2: [
          `أضف \`GROUP BY\` متبوعة باسم العمود غير المجمّع لتظهر نتيجة لكل مجموعة على حدة.`,
          `Add \`GROUP BY\` with the non-aggregated column so SQL computes one aggregate per group.`
        ],
        visual: [
          `SELECT Dept, COUNT(*) FROM ... GROUP BY Dept ✅`,
          `SELECT Dept, COUNT(*) FROM ... GROUP BY Dept ✅`
        ],
        steps: [
          `يا كمبيوتر: دالة التجميع بتدمج كل الصفوف في صف واحد؛ لو عاوز رقم لكل فئة، \`GROUP BY\` هي اللي بتقسّمهم لمجموعات.`,
          `Step-by-step: aggregates collapse rows into one total unless \`GROUP BY\` splits them into groups first.`
        ],
        analogy: [
          `زي ما تطلب "اسم القسم وعدد طلابه" — لازم الأول تقسّم الطلاب حسب القسم (\`GROUP BY\`) علشان تعدّ كل قسم لوحده.`,
          `To report "department name and student count", you must first group students by department (\`GROUP BY\`).`
        ]
      };
    }
  }

  // 6. Contradictory AND range: col > 90 AND col < 50
  const contra = /\b([A-Za-z_][\w.]*)\s*(?:>|>=)\s*(\d+)\s+AND\s+\1\s*(?:<|<=)\s*(\d+)\b/i.exec(clean);
  if (contra && Number(contra[2]) >= Number(contra[3])) {
    const ln = lineOfOffset(clean, contra.index);
    return {
      ruleId: "sql-contradictory-and",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `شرط مستحيل في السطر ${arNum(ln)}: \`${contra[1]} > ${contra[2]} AND ${contra[1]} < ${contra[3]}\` — مفيش رقم أكبر من ${contra[2]} وأصغر من ${contra[3]} في نفس الوقت!`,
        `Impossible condition on line ${ln}: no value of \`${contra[1]}\` can be both greater than ${contra[2]} and less than ${contra[3]} at once.`
      ],
      tier2: [
        `راجع علامتي \`>\` و\`<\` أو هل المفروض تستخدم \`OR\` بدل \`AND\` في السطر ${arNum(ln)}.`,
        `Check the comparison directions or whether you meant \`OR\` instead of \`AND\` on line ${ln}.`
      ],
      visual: [
        `AND (لازم الشرطين معًا)  ↔  OR (يكفي تحقق أحدهما)`,
        `AND (both must hold simultaneously)  ↔  OR (either condition matches)`
      ],
      steps: [
        `يا كمبيوتر: جرّب أي رقم لـ \`${contra[1]}\` — لو أكبر من ${contra[2]} هيفشل في الشرط التاني، فالناتج دايمًا 0 صفوف.`,
        `Step-by-step: test any number for \`${contra[1]}\` — both sides can never be true simultaneously, yielding 0 rows.`
      ],
      analogy: [
        `زي ما تبحث عن شخص طوله أكبر من 190 سم وأقصر من 150 سم في نفس اللحظة!`,
        `Like searching for someone taller than 190cm and shorter than 150cm at the same time!`
      ]
    };
  }

  // 7. ORDER BY direction mismatch vs target (scoped strictly to top-level ORDER BY clause)
  const userOrder = extractOrderByClause(topLevelClean);
  const targetOrder = extractOrderByClause(topLevelTarget);
  if (userOrder && targetOrder) {
    const targetDesc = /\bDESC\b/i.test(targetOrder);
    const userDesc = /\bDESC\b/i.test(userOrder);
    if (targetDesc !== userDesc) {
      const ln = lineOfOffset(topLevelClean, topLevelClean.search(/\bORDER\s+BY\b/i));
      return {
        ruleId: "sql-order-direction",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          targetDesc
            ? `اتجاه الترتيب في السطر ${arNum(ln)} تصاعدي (الافتراضي)، لكن المطلوب ترتيب تنازلي باستخدام \`DESC\`.`
            : `استخدمت \`DESC\` (تنازلي) في السطر ${arNum(ln)}، بينما المطلوب ترتيب تصاعدي (\`ASC\` أو بدون \`DESC\`).`,
          targetDesc
            ? `Your \`ORDER BY\` on line ${ln} sorts ascending by default, while this task expects descending order (\`DESC\`).`
            : `Your \`ORDER BY\` on line ${ln} uses \`DESC\`, while this task expects ascending order.`
        ],
        tier2: [
          targetDesc
            ? `أضف \`DESC\` بعد اسم العمود في \`ORDER BY\` بالسطر ${arNum(ln)} ليظهر الأكبر أولًا.`
            : `أزل \`DESC\` (أو استخدم \`ASC\`) في \`ORDER BY\` بالسطر ${arNum(ln)} ليظهر الأصغر أولًا.`,
          targetDesc
            ? `Add \`DESC\` after the column in \`ORDER BY\` on line ${ln} so largest values come first.`
            : `Remove \`DESC\` (or use \`ASC\`) in \`ORDER BY\` on line ${ln} so smallest values come first.`
        ],
        visual: [
          `ASC: الأصغر ← الأكبر  |  DESC: الأكبر ← الأصغر`,
          `ASC: smallest → largest  |  DESC: largest → smallest`
        ],
        steps: [
          `يا كمبيوتر: بدون كتابة \`DESC\`، SQL بترتّب تصاعديًا (\`ASC\`) تلقائيًا.`,
          `Step-by-step: SQL defaults to ascending (\`ASC\`) whenever \`DESC\` is omitted.`
        ],
        analogy: [
          `\`DESC\` زي قائمة أوائل الدفعة (أعلى درجة فوق)، و\`ASC\` زي ترتيب الأسعار من الأرخص للأغلى.`,
          `\`DESC\` is a leaderboard (highest first); \`ASC\` is sorting prices lowest to highest.`
        ]
      };
    }
  }

  // 8. Missing DISTINCT when top-level target expects SELECT DISTINCT
  if (/\bSELECT\s+DISTINCT\b/i.test(topLevelTarget) && /\bSELECT\b/i.test(topLevelClean) && !/\bSELECT\s+DISTINCT\b/i.test(topLevelClean)) {
    const ln = lineOfOffset(topLevelClean, topLevelClean.search(/\bSELECT\b/i));
    return {
      ruleId: "sql-missing-distinct",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} الناتج فيه صفوف مكرّرة — استخدم \`SELECT DISTINCT\` لإزالة التكرار.`,
        `On line ${ln}, duplicate values remain in the output — use \`SELECT DISTINCT\` to return unique values.`
      ],
      tier2: [
        `أضف كلمة \`DISTINCT\` مباشرة بعد \`SELECT\` في السطر ${arNum(ln)}.`,
        `Add \`DISTINCT\` immediately after \`SELECT\` on line ${ln}.`
      ],
      visual: [
        `SELECT (كل الصفوف بما فيها المكرر)  ↔  SELECT DISTINCT (قيم فريدة فقط)`,
        `SELECT (all rows)  ↔  SELECT DISTINCT (unique values only)`
      ],
      steps: [
        `يا كمبيوتر: \`DISTINCT\` بتمر على النتيجة وتحتفظ بنسخة واحدة بس من كل قيمة مكرّرة.`,
        `Step-by-step: \`DISTINCT\` deduplicates the result so each unique value appears once.`
      ],
      analogy: [
        `زي ما تسأل "إيه المدن اللي فيها عملاء؟" فعايز كل مدينة تتكتب مرة واحدة مش تتكرر مع كل عميل.`,
        `Like asking which cities have customers — you want each city listed once, not repeated per customer.`
      ]
    };
  }

  return null;
}

function diagnoseCsharpLogic(userCode: string, targetCode: string): SemanticLogicDiagnosis | null {
  const clean = stripStringsAndComments(userCode, false);
  const cleanTarget = stripStringsAndComments(targetCode, false);

  // 1. Single quotes used for multi-character string literal in C#: 'hello'
  // Mask comments and double-quoted/verbatim string contents first so valid quotes inside strings are ignored.
  const rawNoStrings = userCode
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "))
    .replace(/@"(?:""|[^"])*"/g, m => m.replace(/[^\n]/g, " "))
    .replace(/"(?:\\.|[^"\\])*"/g, m => m.replace(/[^\n]/g, " "));
  const badCharStr = /'[^'\\\r\n]{2,}'/.exec(rawNoStrings);
  if (badCharStr) {
    const ln = lineOfOffset(rawNoStrings, badCharStr.index);
    return {
      ruleId: "cs-single-quote-string",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} كتبت النص ${badCharStr[0]} بعلامة تنصيص مفردة — في C# العلامة \`'\` لحرف واحد (\`char\`) فقط، أما النص (\`string\`) فلازم \`"..."\`.`,
        `On line ${ln}, ${badCharStr[0]} uses single quotes — in C#, single quotes are only for a single \`char\`; strings must use double quotes \`"..."\`.`
      ],
      tier2: [
        `استبدل علامتي التنصيص المفردتين بعلامتي تنصيص مزدوجتين \`"..."\` في السطر ${arNum(ln)}.`,
        `Replace the single quotes with double quotes \`"..."\` on line ${ln}.`
      ],
      visual: [
        `'A' ← char (حرف واحد)  |  "Hello" ← string (نص كامل)`,
        `'A' → char (1 character)  |  "Hello" → string (text)`
      ],
      steps: [
        `يا كمبيوتر: مترجم C# أول ما يشوف \`'\` بيتوقع حرفًا واحدًا بس ويرفض أي نص أطول.`,
        `Step-by-step: the C# compiler expects exactly one character inside single quotes and rejects multi-character strings.`
      ],
      analogy: [
        `علامة \`'\` زي ظرف صغير يشيل حرف واحد بس، أما \`"\` فهي مظروف يشيل كلمة أو جملة كاملة.`,
        `Single quotes hold one character; double quotes hold a full word or sentence.`
      ]
    };
  }

  // 2. Off-by-one Length/Count bound: i <= arr.Length or i <= list.Count
  const lenLe = /\bfor\s*\([^;]*;\s*([a-zA-Z_]\w*)\s*<=\s*([a-zA-Z_]\w*)\.(Length|Count)\b/.exec(clean);
  if (lenLe) {
    const ln = lineOfOffset(clean, lenLe.index);
    const [, idxVar, colName, prop] = lenLe;
    return {
      ruleId: "cs-off-by-one-length",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `تجاوز حدود الفهرس في السطر ${arNum(ln)}: \`${idxVar} <= ${colName}.${prop}\` هيرمي \`IndexOutOfRangeException\` لأن آخر فهرس هو \`${prop} - 1\`.`,
        `Index out of bounds on line ${ln}: \`${idxVar} <= ${colName}.${prop}\` throws \`IndexOutOfRangeException\` because the last valid index is \`${prop} - 1\`.`
      ],
      tier2: [
        `غيّر \`<=\` إلى \`<\` في شرط الحلقة بالسطر ${arNum(ln)}.`,
        `Change \`<=\` to \`<\` in the loop condition on line ${ln}.`
      ],
      visual: [
        `فهارس C#: 0 .. (${prop} - 1)  |  عند ${prop} = IndexOutOfRangeException ❌`,
        `C# indices: 0 .. (${prop} - 1)  |  at ${prop} = IndexOutOfRangeException ❌`
      ],
      steps: [
        `يا كمبيوتر: لو عدد العناصر 4 (فهارس 0 و 1 و 2 و 3)، الوصول للفهرس 4 يخرج برّه المصفوفة ويوقف البرنامج.`,
        `Step-by-step: with 4 elements (indices 0–3), accessing index 4 steps outside the collection and crashes.`
      ],
      analogy: [
        `زي 4 أدراج مرقّمين من 0 إلى 3 — محاولة فتح الدرج رقم 4 تخرج برّه الدولاب!`,
        `Like 4 drawers numbered 0–3 — reaching for drawer #4 goes outside the cabinet!`
      ]
    };
  }

  // 3. Integer division truncation when decimal/double is expected
  const intDiv = /\b(?:double|decimal)\s+[a-zA-Z_]\w*\s*=\s*(\d+)\s*\/\s*(\d+)\s*;/.exec(clean);
  if (intDiv && Number(intDiv[2]) !== 0 && Number(intDiv[1]) % Number(intDiv[2]) !== 0) {
    const ln = lineOfOffset(clean, intDiv.index);
    return {
      ruleId: "cs-int-division",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `قسمة أعداد صحيحة في السطر ${arNum(ln)}: \`${intDiv[1]} / ${intDiv[2]}\` بتحسب كـ \`int\` وتقطع الكسر قبل الحفظ! اكتب \`${intDiv[1]}.0\` أو \`(double)\`.`,
        `Integer division on line ${ln}: \`${intDiv[1]} / ${intDiv[2]}\` evaluates as \`int\` and drops the fractional part before assignment. Use \`${intDiv[1]}.0\` or cast to \`(double)\`.`
      ],
      tier2: [
        `حوّل أحد طرفي القسمة لعدد عشري مثل \`${intDiv[1]}.0 / ${intDiv[2]}\` في السطر ${arNum(ln)}.`,
        `Make at least one operand floating-point (e.g., \`${intDiv[1]}.0 / ${intDiv[2]}\`) on line ${ln}.`
      ],
      visual: [
        `5 / 2 = 2 (قسمة صحيحة)  |  5.0 / 2 = 2.5 (قسمة عشرية) ✅`,
        `5 / 2 = 2 (integer division)  |  5.0 / 2 = 2.5 (decimal division) ✅`
      ],
      steps: [
        `يا كمبيوتر: في C#، قسمة \`int\` على \`int\` بتطلع \`int\` دايمًا وتشيل الباقي العشري حتى لو خزّنتها في \`double\`.`,
        `Step-by-step: in C#, dividing two \`int\` values produces an \`int\` (truncating decimals) before storing into \`double\`.`
      ],
      analogy: [
        `زي ما تقسّم 5 تفاحات على شخصين وتقول "كل واحد ياخد تفاحتين صحاح" وتنسى النص تفاحة إلا لو سمحت بالكسور.`,
        `Like dividing 5 apples between 2 people and keeping only whole apples unless you allow fractions.`
      ]
    };
  }

  // 4. Accumulator overwritten inside loop in C# (balanced braces)
  const csAccRe = /\b(?:int|double|decimal)\s+(sum|total|count)\s*=\s*0(?:\.0)?\s*;/g;
  let csAcc: RegExpExecArray | null;
  while ((csAcc = csAccRe.exec(clean))) {
    const accName = csAcc[1];
    const loopStartRe = /\b(?:for|foreach|while)\s*\([^)]*\)\s*\{/g;
    let loopMatch: RegExpExecArray | null;
    while ((loopMatch = loopStartRe.exec(clean))) {
      const braceIdx = loopMatch.index + loopMatch[0].length - 1;
      const block = extractBalancedBlock(clean, braceIdx);
      if (!block) continue;
      const redecl = new RegExp(`\\b(?:int|double|decimal|var)\\s+${escapeRe(accName)}\\s*=`).exec(block.body);
      if (redecl) {
        const ln = lineOfOffset(clean, braceIdx + 1 + redecl.index);
        return {
          ruleId: "cs-loop-redeclaration",
          lineNumber: ln,
          snippet: lineText(userCode, ln),
          tier1: [
            `في السطر ${arNum(ln)} أعدت تعريف \`${accName}\` داخل الحلقة — ده بيصنع متغيرًا جديدًا كل دورة بدل ما يحدّث المتغير الأصلي!`,
            `On line ${ln}, \`${accName}\` is re-declared inside the loop, creating a new local variable instead of updating the outer total.`
          ],
          tier2: [
            `احذف النوع قبل \`${accName}\` في السطر ${arNum(ln)} واستخدم \`${accName} += ...\`.`,
            `Remove the type declaration before \`${accName}\` on line ${ln} and use \`${accName} += ...\`.`
          ],
          visual: [
            `خارج الحلقة: int ${accName} = 0;  ←  داخل الحلقة: ${accName} += ... ✅`,
            `Outside loop: int ${accName} = 0;  →  inside loop: ${accName} += ... ✅`
          ],
          steps: [
            `يا كمبيوتر: إعادة كتابة النوع جوا الحلقة بتعمل نسخة مؤقتة بتموت نهاية كل دورة.`,
            `Step-by-step: writing a type inside the loop creates a temporary variable that resets each pass.`
          ],
          analogy: [
            `كأنك بتفتح ورقة حساب جديدة في كل دورة وترمي الورقة القديمة!`,
            `Like starting a brand-new tally sheet on every iteration and throwing away the previous one!`
          ]
        };
      }
      const ow = new RegExp(`(?<!\\.)\\b${escapeRe(accName)}\\s*=(?!=)\\s*([^;\\n]+)`).exec(block.body);
      if (ow && !new RegExp(`\\b${escapeRe(accName)}\\b`).test(ow[1])) {
        const ln = lineOfOffset(clean, braceIdx + 1 + ow.index);
        return {
          ruleId: "cs-accumulator-overwrite",
          lineNumber: ln,
          snippet: lineText(userCode, ln),
          tier1: [
            `في السطر ${arNum(ln)} كتبت \`${accName} = ...\` داخل الحلقة — ده يستبدل المجموع السابق بدل ما يجمع عليه!`,
            `On line ${ln}, \`${accName} = ...\` inside the loop overwrites the previous total instead of adding to it.`
          ],
          tier2: [
            `استبدل \`=\` بـ \`+=\` في السطر ${arNum(ln)} لتجميع القيم عبر الدورات.`,
            `Replace \`=\` with \`+=\` on line ${ln} to accumulate values across iterations.`
          ],
          visual: [
            `قبل الدورة (${accName}) + القيمة الجديدة ← ${accName} (+=)`,
            `Previous (${accName}) + new value → updated ${accName} (+=)`
          ],
          steps: [
            `يا كمبيوتر: علامة \`=\` لوحدها بتمسح المجموع القديم في كل دورة وتحتفظ بآخر قيمة فقط.`,
            `Step-by-step: plain \`=\` replaces the running total on every pass, leaving only the last value.`
          ],
          analogy: [
            `زي حصالة: \`+=\` بتضيف فوق الموجود، أما \`=\` بتفرّغ الحصالة وتحط آخر مبلغ بس!`,
            `Like a piggy bank: \`+=\` adds to what is inside, while \`=\` replaces everything with the last coin!`
          ]
        };
      }
    }
  }

  // 5. Console.Write vs Console.WriteLine when target uses WriteLine
  if (/\bConsole\.WriteLine\b/.test(cleanTarget) && /\bConsole\.Write\s*\(/.test(clean) && !/\bConsole\.WriteLine\b/.test(clean)) {
    const wMatch = /\bConsole\.Write\s*\(/.exec(clean)!;
    const ln = lineOfOffset(clean, wMatch.index);
    return {
      ruleId: "cs-write-vs-writeline",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} استخدمت \`Console.Write\` بدون سطر جديد — المطلوب \`Console.WriteLine\` علشان كل ناتج يطبع في سطر مستقل.`,
        `On line ${ln}, \`Console.Write\` prints without a newline — use \`Console.WriteLine\` so each output appears on its own line.`
      ],
      tier2: [
        `غيّر \`Console.Write\` إلى \`Console.WriteLine\` في السطر ${arNum(ln)}.`,
        `Change \`Console.Write\` to \`Console.WriteLine\` on line ${ln}.`
      ],
      visual: [
        `Console.Write (نفس السطر)  ↔  Console.WriteLine (يطبع وينزل سطر جديد)`,
        `Console.Write (same line)  ↔  Console.WriteLine (prints + newline)`
      ],
      steps: [
        `يا كمبيوتر: \`Write\` بيلزق المخرجات جنب بعض في نفس السطر؛ \`WriteLine\` بينزل سطر بعد كل طباعة.`,
        `Step-by-step: \`Write\` keeps outputs joined on one line; \`WriteLine\` adds a line break after printing.`
      ],
      analogy: [
        `الفرق بين الكتابة جنب بعض على نفس السطر وبين الضغط على Enter بعد كل جملة.`,
        `Like typing continuously on one line versus pressing Enter after each output.`
      ]
    };
  }

  // 6. Non-void method missing return statement (balanced braces)
  const methodStartRe = /\b(?:public\s+|private\s+|protected\s+|internal\s+)?(?:static\s+|async\s+)*(int|double|decimal|string|bool)\s+[A-Za-z_]\w*\s*\([^)]*\)\s*\{/g;
  let methodMatch: RegExpExecArray | null;
  while ((methodMatch = methodStartRe.exec(clean))) {
    const braceIdx = methodMatch.index + methodMatch[0].length - 1;
    const block = extractBalancedBlock(clean, braceIdx);
    if (!block) continue;
    if (!/\breturn\b/.test(block.body)) {
      const ln = lineOfOffset(clean, methodMatch.index);
      return {
        ruleId: "cs-missing-return",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} الدالة نوع إرجاعها \`${methodMatch[1]}\` لكنها ما فيهاش \`return\` — في C# الدالة غير \`void\` لازم تُرجع قيمة من نفس نوعها.`,
          `On line ${ln}, this \`${methodMatch[1]}\` method has no \`return\` statement — non-\`void\` methods in C# must return a matching value.`
        ],
        tier2: [
          `أضف \`return ...;\` بقيمة من نوع \`${methodMatch[1]}\` في نهاية الدالة.`,
          `Add \`return ...;\` with a \`${methodMatch[1]}\` value before the method ends.`
        ],
        visual: [
          `نوع الدالة (${methodMatch[1]}) ← return قيمة من نفس النوع ✅`,
          `Method type (${methodMatch[1]}) → return matching value ✅`
        ],
        steps: [
          `يا كمبيوتر: الطباعة بـ \`Console.WriteLine\` لا تغني عن \`return\`؛ المترجم ينتظر قيمة مُرجَعة من نوع \`${methodMatch[1]}\`.`,
          `Step-by-step: printing does not satisfy a \`${methodMatch[1]}\` return type; the compiler requires a \`return\` statement.`
        ],
        analogy: [
          `زي دالة موعودة ترجّعلك فاتورة (\`${methodMatch[1]}\`) بس اكتفت إنها تقرأها بصوت عالي وما سلّمتهاش!`,
          `Like a method promising to hand back a receipt (\`${methodMatch[1]}\`), but only reading it aloud without returning it!`
        ]
      };
    }
  }

  return null;
}

function diagnoseAngularLogic(userCode: string, targetCode: string): SemanticLogicDiagnosis | null {
  const clean = stripStringsAndComments(userCode, false);
  const noHtmlComments = userCode.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, " "));
  const cleanTarget = stripStringsAndComments(targetCode, false);

  // 1. Forgetting () when reading an Angular signal in template or TS
  const sigDeclRe = /(?:const|let|readonly|private|protected|public)?\s*([a-zA-Z_$][\w$]*)\s*=\s*signal\b/g;
  let sigMatch: RegExpExecArray | null;
  while ((sigMatch = sigDeclRe.exec(clean))) {
    const sigName = sigMatch[1];
    const esc = escapeRe(sigName);
    // Check template interpolation: {{ count }} or {{ this.count }} without ()
    const tplRe = new RegExp(`\\{\\{\\s*(?:this\\.)?${esc}\\s*(?:[+|}\\-*/?:])`);
    const tplHit = tplRe.exec(noHtmlComments);
    if (tplHit) {
      const ln = lineOfOffset(noHtmlComments, tplHit.index);
      return {
        ruleId: "angular-signal-missing-call",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} قرأت الإشارة \`${sigName}\` بدون \`()\` — في Angular الـ signal دالة لازم تُستدعى بـ \`${sigName}()\` علشان تطلع قيمتها مش كائن الدالة!`,
          `On line ${ln}, signal \`${sigName}\` is read without \`()\` — in Angular, call \`${sigName}()\` to read its value instead of rendering the signal function itself.`
        ],
        tier2: [
          `أضف القوسين \`()\` بعد \`${sigName}\` في السطر ${arNum(ln)} لتصبح \`${sigName}()\`.`,
          `Add parentheses \`()\` after \`${sigName}\` on line ${ln} so it becomes \`${sigName}()\`.`
        ],
        visual: [
          `{{ ${sigName}() }} ✅ (قيمة الإشارة)  |  {{ ${sigName} }} ❌ (الدالة نفسها)`,
          `{{ ${sigName}() }} ✅ (signal value)  |  {{ ${sigName} }} ❌ (function ref)`
        ],
        steps: [
          `يا كمبيوتر: \`${sigName}\` عبارة عن signal؛ من غير \`()\` بترجّع الدالة نفسها، ومع \`()\` بتقرأ القيمة الحالية وتتبع التحديثات.`,
          `Step-by-step: \`${sigName}\` is a signal function; omitting \`()\` returns the function reference, while \`${sigName}()\` reads and tracks its current value.`
        ],
        analogy: [
          `الـ signal زي جرس لو بصّيت عليه بس (\`${sigName}\`) ما بيرنّش، لازم تضغط عليه (\`${sigName}()\`) علشان يديك القيمة!`,
          `A signal is like a getter box — you have to open it with \`()\` to read the value inside.`
        ]
      };
    }

    // Check TS usage after declaration end (bare identifier not followed by (, .set, .update, .asReadonly, =, :)
    let declEnd = sigMatch.index + sigMatch[0].length;
    let pDepth = 0;
    while (declEnd < clean.length) {
      const ch = clean[declEnd];
      if (ch === "(") pDepth++;
      else if (ch === ")") pDepth = Math.max(0, pDepth - 1);
      else if (pDepth === 0 && (ch === ";" || ch === "\n")) {
        declEnd++;
        break;
      }
      declEnd++;
    }
    const afterDecl = clean.slice(declEnd);
    const bareRe = new RegExp(`(?<![\\w$]|(?<!\\bthis)\\.)\\b${esc}\\b(?!\\s*(?:\\(|\\.(?:set|update|asReadonly)\\b|=(?!=)|:))`, "g");
    let bareHit: RegExpExecArray | null;
    while ((bareHit = bareRe.exec(afterDecl))) {
      const absIdx = declEnd + bareHit.index;
      // Skip if this is just inside a comment/string-masked line or preceded by a declaration keyword
      const beforeWord = clean.slice(Math.max(0, absIdx - 18), absIdx);
      if (/\b(?:const|let|var|readonly|private|protected|public|function)\s+$/.test(beforeWord)) continue;
      // Skip if target itself also has the exact bare reference
      if (cleanTarget && new RegExp(`\\b${esc}\\s*\\(`).test(cleanTarget) === false) continue;
      const ln = lineOfOffset(clean, absIdx);
      return {
        ruleId: "angular-signal-missing-call",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} استخدمت الإشارة \`${sigName}\` بدون \`()\` — لقراءة قيمة signal في TypeScript لازم تستدعيها بـ \`${sigName}()\`.`,
          `On line ${ln}, signal \`${sigName}\` is read without \`()\` — call \`${sigName}()\` in TypeScript to read its current value.`
        ],
        tier2: [
          `أضف \`()\` بعد \`${sigName}\` في السطر ${arNum(ln)} (أو استخدم \`.set()\` / \`.update()\` لتغيير قيمتها).`,
          `Add \`()\` after \`${sigName}\` on line ${ln} (or use \`.set()\` / \`.update()\` to modify it).`
        ],
        visual: [
          `${sigName}() ✅ (قراءة القيمة)  |  ${sigName}.set(v) ✅ (تعديل)  |  ${sigName} ❌`,
          `${sigName}() ✅ (read value)  |  ${sigName}.set(v) ✅ (write)  |  ${sigName} ❌`
        ],
        steps: [
          `يا كمبيوتر: بدون \`()\` بتتعامل مع كائن الـ signal نفسه مش القيمة اللي جواه، فالمقارنة أو الحساب هيطلع نتيجة غلط.`,
          `Step-by-step: without \`()\`, you operate on the signal function wrapper instead of its stored value.`
        ],
        analogy: [
          `زي ما تحاول تجمع "اسم الحساب البنكي" بدل ما تفتح الرصيد اللي جواه بـ \`()\`.`,
          `Like doing math on the vault itself instead of reading the number inside it with \`()\`.`
        ]
      };
    }
  }

  // 2. @for control flow missing required `track` expression
  const forMatch = /@for\s*\(([^)]*)\)/.exec(noHtmlComments);
  if (forMatch && !/\btrack\b/.test(forMatch[1])) {
    const ln = lineOfOffset(noHtmlComments, forMatch.index);
    return {
      ruleId: "angular-for-missing-track",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} استخدمت \`@for\` بدون \`track\` — Angular يشترط تعبير \`track\` لتتبع كل عنصر في القائمة بكفاءة.`,
        `On line ${ln}, \`@for\` is missing the required \`track\` expression — Angular requires \`track\` to identify each list item.`
      ],
      tier2: [
        `أضف \`; track item.id\` (أو \`; track $index\`) داخل أقواس \`@for (...)\` في السطر ${arNum(ln)}.`,
        `Add \`; track item.id\` (or \`; track $index\`) inside \`@for (...)\` on line ${ln}.`
      ],
      visual: [
        `@for (item of items; track item.id) { ... } ✅`,
        `@for (item of items; track item.id) { ... } ✅`
      ],
      steps: [
        `يا كمبيوتر: كل ما القائمة تتغيّر، \`track\` بيقولي أي عنصر اتضاف أو اتشال من غير ما أعيد رسم القائمة كلها.`,
        `Step-by-step: \`track\` lets Angular match old and new DOM nodes without re-rendering the entire list.`
      ],
      analogy: [
        `زي رقم الجلوس لكل طالب؛ \`track\` بيخلّي Angular يعرف كل عنصر بهويته لما الترتيب يتغيّر.`,
        `Like a student ID badge — \`track\` lets Angular recognize each item even when the list updates.`
      ]
    };
  }

  // 3. Missing () in event binding: (click)="fn"
  const evtMatch = /\(\s*(?:click|submit|change|input|keyup|keydown)\s*\)\s*=\s*"\s*([a-zA-Z_$][\w$.]*)\s*"/.exec(noHtmlComments);
  if (evtMatch) {
    const ln = lineOfOffset(noHtmlComments, evtMatch.index);
    const handler = evtMatch[1];
    return {
      ruleId: "angular-event-missing-call",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} ربطت الحدث بالدالة \`${handler}\` بدون \`()\` — في قوالب Angular لازم تكتب \`${handler}()\` علشان الدالة تتنفّذ لما الحدث يحصل!`,
        `On line ${ln}, the event binding references \`${handler}\` without \`()\` — Angular templates must call \`${handler}()\` to run the handler.`
      ],
      tier2: [
        `أضف القوسين \`()\` بعد \`${handler}\` داخل علامتي التنصيص في السطر ${arNum(ln)}.`,
        `Add parentheses \`()\` after \`${handler}\` inside the quotes on line ${ln}.`
      ],
      visual: [
        `(click)="${handler}()" ✅ (تنفيذ)  |  (click)="${handler}" ❌ (مجرد إشارة بدون تنفيذ)`,
        `(click)="${handler}()" ✅ (invokes)  |  (click)="${handler}" ❌ (does not run)`
      ],
      steps: [
        `يا كمبيوتر: قالب Angular بيقيّم التعبير داخل \`"..."\` عند وقوع الحدث؛ من غير \`()\` بيجيب الدالة بس ما بيشغّلهاش.`,
        `Step-by-step: Angular evaluates the binding expression when the event fires; without \`()\`, the function is referenced but never invoked.`
      ],
      analogy: [
        `زي ما تكتب رقم تليفون الطوارئ على الزرار من غير ما تضغط اتصال (\`()\`).`,
        `Like naming the action on a button without actually pressing the call button (\`()\`).`
      ]
    };
  }

  return null;
}

function diagnoseCssLogic(userCode: string, targetCode: string): SemanticLogicDiagnosis | null {
  const clean = userCode.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "));
  const cleanTarget = targetCode.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "));

  // 1. justify-content / align-items without display: flex|grid in the same rule block
  const checkBlock = (body: string, baseOffset: number): SemanticLogicDiagnosis | null => {
    const alignHit = /\b(justify-content|align-items)\s*:/i.exec(body);
    if (!alignHit) return null;
    if (/\bdisplay\s*:\s*(?:inline-)?(?:flex|grid)\b/i.test(body)) return null;
    // Avoid false positive if the target snippet itself omits display (e.g., partial CSS rule step)
    if (cleanTarget.trim() && /\b(justify-content|align-items)\s*:/i.test(cleanTarget) && !/\bdisplay\s*:\s*(?:inline-)?(?:flex|grid)\b/i.test(cleanTarget)) {
      return null;
    }
    const ln = lineOfOffset(clean, baseOffset + alignHit.index);
    const prop = alignHit[1];
    return {
      ruleId: "css-flex-align-without-display",
      lineNumber: ln,
      snippet: lineText(userCode, ln),
      tier1: [
        `في السطر ${arNum(ln)} كتبت \`${prop}\` بدون تفعيل \`display: flex\` أو \`display: grid\` في نفس القاعدة — فالمتصفح هيتجاهل المحاذاة!`,
        `On line ${ln}, \`${prop}\` is used without \`display: flex\` or \`display: grid\` in the same rule block, so the browser ignores alignment.`
      ],
      tier2: [
        `أضف \`display: flex;\` (أو \`display: grid;\`) قبل \`${prop}\` داخل نفس الأقواس \`{ ... }\`.`,
        `Add \`display: flex;\` (or \`display: grid;\`) inside the same \`{ ... }\` block as \`${prop}\`.`
      ],
      visual: [
        `display: flex; + ${prop}: ... ✅  |  ${prop}: ... وحدها ❌`,
        `display: flex; + ${prop}: ... ✅  |  ${prop}: ... alone ❌`
      ],
      steps: [
        `يا كمبيوتر: خاصية \`${prop}\` بتشتغل فقط على حاوية Flex أو Grid؛ من غير \`display\` تبقى غير فعّالة.`,
        `Step-by-step: \`${prop}\` only takes effect on a flex or grid container; without \`display\`, layout stays normal.`
      ],
      analogy: [
        `زي ما تقول للعناصر "صفّوا في النص" (\`${prop}\`) قبل ما تعلن إن المربع ده طابور مرن (\`display: flex\`).`,
        `Like asking items to align along a track before turning the container into a flex/grid layout.`
      ]
    };
  };

  if (clean.includes("{")) {
    let idx = 0;
    while (idx < clean.length) {
      const openIdx = clean.indexOf("{", idx);
      if (openIdx < 0) break;
      const block = extractBalancedBlock(clean, openIdx);
      if (!block) break;
      const hit = checkBlock(block.body, openIdx + 1);
      if (hit) return hit;
      idx = block.endIndex + 1;
    }
  } else {
    const hit = checkBlock(clean, 0);
    if (hit) return hit;
  }

  // 2. Numeric padding / margin / width missing a CSS unit (0 is allowed unitless)
  const unitPropRe = /\b((?:padding|margin|width)(?:-(?:top|right|bottom|left|inline|block))?)\s*:\s*([^;{}\n]+)/gi;
  let propMatch: RegExpExecArray | null;
  while ((propMatch = unitPropRe.exec(clean))) {
    const prop = propMatch[1];
    const value = propMatch[2].trim();
    if (/calc\(|var\(/i.test(value)) continue;
    const tokens = value.split(/\s+/);
    const badToken = tokens.find(tok => /^-?(?:[1-9]\d*(?:\.\d+)?|0\.\d+)$/.test(tok));
    if (badToken) {
      const ln = lineOfOffset(clean, propMatch.index);
      return {
        ruleId: "css-missing-unit",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} القيمة \`${badToken}\` في خاصية \`${prop}\` بدون وحدة قياس (مثل \`px\` أو \`rem\` أو \`%\`) — المتصفح بيرفض الرقم غير الصفري بدون وحدة!`,
          `On line ${ln}, \`${badToken}\` in \`${prop}\` is missing a CSS unit (such as \`px\`, \`rem\`, or \`%\`) — browsers ignore non-zero unitless lengths.`
        ],
        tier2: [
          `أضف وحدة القياس المناسبة بعد \`${badToken}\` مثل \`${badToken}px\` في السطر ${arNum(ln)}.`,
          `Append a unit after \`${badToken}\`, such as \`${badToken}px\`, on line ${ln}.`
        ],
        visual: [
          `${prop}: ${badToken}px; ✅  |  ${prop}: ${badToken}; ❌ (الصفر فقط مسموح بدون وحدة)`,
          `${prop}: ${badToken}px; ✅  |  ${prop}: ${badToken}; ❌ (only 0 can be unitless)`
        ],
        steps: [
          `يا كمبيوتر: الرقم \`${badToken}\` لوحده مش معروف هو بكسل ولا نسبة مئوية ولا \`rem\`، فالمتصفح يتجاهل السطر كله.`,
          `Step-by-step: without a unit, the browser cannot tell if \`${badToken}\` means pixels, percent, or \`rem\`, so it drops the declaration.`
        ],
        analogy: [
          `زي ما تقول للخياط "العرض 20" من غير ما تحدّد: 20 سنتيمتر ولا 20 متر!`,
          `Like saying "make the width 20" without specifying centimeters, inches, or pixels.`
        ]
      };
    }
  }

  return null;
}

function diagnoseHtmlLogic(userCode: string, _targetCode: string): SemanticLogicDiagnosis | null {
  const clean = userCode.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, " "));

  // 1. <img> missing alt attribute
  const imgRe = /<img\b([^>]*)>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgRe.exec(clean))) {
    if (!/\balt\s*=/i.test(imgMatch[1])) {
      const ln = lineOfOffset(clean, imgMatch.index);
      return {
        ruleId: "html-img-missing-alt",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} وسم \`<img>\` ناقص خاصية \`alt\` — الوصف البديل مهم لإمكانية الوصول (قارئات الشاشة) ولما الصورة ما تتحمّلش.`,
          `On line ${ln}, the \`<img>\` tag is missing an \`alt\` attribute — alternative text is essential for accessibility and fallback display.`
        ],
        tier2: [
          `أضف \`alt="وصف مختصر للصورة"\` داخل وسم \`<img>\` في السطر ${arNum(ln)}.`,
          `Add \`alt="short description"\` inside the \`<img>\` tag on line ${ln}.`
        ],
        visual: [
          `<img src="..." alt="وصف الصورة"> ✅  |  <img src="..."> ❌`,
          `<img src="..." alt="description"> ✅  |  <img src="..."> ❌`
        ],
        steps: [
          `يا كمبيوتر: لو الصورة فشلت في التحميل أو استخدم شخص قارئ شاشة، نص \`alt\` هو اللي بيشرح محتوى الصورة.`,
          `Step-by-step: screen readers and broken-image states rely on \`alt\` to describe what the image shows.`
        ],
        analogy: [
          `زي تعليق مكتوب تحت صورة في كتاب — لو الصورة اختفت أو ما بتتشافش، التعليق يوصل الفكرة.`,
          `Like a caption behind a photo — if the image cannot be seen or loaded, \`alt\` explains it.`
        ]
      };
    }
  }

  // 2. <a> missing href attribute
  const anchorRe = /<a\b([^>]*)>/gi;
  let aMatch: RegExpExecArray | null;
  while ((aMatch = anchorRe.exec(clean))) {
    if (!/\bhref\s*=/i.test(aMatch[1])) {
      const ln = lineOfOffset(clean, aMatch.index);
      return {
        ruleId: "html-a-missing-href",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} وسم \`<a>\` ناقص خاصية \`href\` — من غير \`href\` الرابط مش هيبقى قابل للنقر أو التنقل!`,
          `On line ${ln}, the \`<a>\` tag is missing an \`href\` attribute — without \`href\`, it is not a clickable link.`
        ],
        tier2: [
          `أضف \`href="https://..."\` أو \`href="#section"\` داخل وسم \`<a>\` في السطر ${arNum(ln)}.`,
          `Add \`href="https://..."\` or \`href="#section"\` inside the \`<a>\` tag on line ${ln}.`
        ],
        visual: [
          `<a href="...">نص الرابط</a> ✅  |  <a>نص عادي</a> ❌`,
          `<a href="...">Link text</a> ✅  |  <a>Plain text</a> ❌`
        ],
        steps: [
          `يا كمبيوتر: وسم \`<a>\` بيحتاج عنوان وجهة في \`href\` علشان المتصفح يفعّله كرابط تشعبي.`,
          `Step-by-step: an \`<a>\` element needs an \`href\` destination for the browser to treat it as an interactive hyperlink.`
        ],
        analogy: [
          `زي لافتة مكتوب عليها "اضغط هنا" بس من غير عنوان يوصل لأي مكان!`,
          `Like a signpost with a label but no destination written on it.`
        ]
      };
    }
  }

  // 3. Unclosed common block tag (<div>, <p>, <section>)
  for (const tag of ["div", "p", "section"]) {
    const openRe = new RegExp(`<${tag}\\b(?![^>]*\\/\\s*>)[^>]*>`, "gi");
    const closeRe = new RegExp(`<\\/${tag}\\s*>`, "gi");
    const opens: number[] = [];
    let om: RegExpExecArray | null;
    while ((om = openRe.exec(clean))) opens.push(om.index);
    const closes = (clean.match(closeRe) || []).length;
    if (opens.length > closes) {
      const ln = lineOfOffset(clean, opens[opens.length - 1]);
      return {
        ruleId: "html-unclosed-block-tag",
        lineNumber: ln,
        snippet: lineText(userCode, ln),
        tier1: [
          `في السطر ${arNum(ln)} فتحت وسم \`<${tag}>\` بدون إغلاقه بـ \`</${tag}>\` — ده ممكن يبوظ ترتيب وتنسيق باقي الصفحة!`,
          `On line ${ln}, a \`<${tag}>\` tag is opened without a matching closing \`</${tag}>\` tag, which can break surrounding layout.`
        ],
        tier2: [
          `أضف وسم الإغلاق \`</${tag}>\` بعد محتوى العنصر المطابق للسطر ${arNum(ln)}.`,
          `Add the closing \`</${tag}>\` tag after the content opened on line ${ln}.`
        ],
        visual: [
          `<${tag}> ... </${tag}> ✅  |  <${tag}> ... (مفتوح) ❌`,
          `<${tag}> ... </${tag}> ✅  |  <${tag}> ... (unclosed) ❌`
        ],
        steps: [
          `يا كمبيوتر: كل وسم \`<${tag}>\` تفتحه لازم تقفله بـ \`</${tag}>\` علشان المتصفح يعرف حدود الصندوق.`,
          `Step-by-step: every opening \`<${tag}>\` needs a matching \`</${tag}>\` so the browser knows where the container ends.`
        ],
        analogy: [
          `زي صندوق فتحت غطاه وحطّيت جواه حاجات بس نسيت تقفله — فتداخل مع الصناديق اللي بعده.`,
          `Like opening a container box and never closing its lid, causing the next elements to spill inside.`
        ]
      };
    }
  }

  return null;
}

export function diagnoseSemanticLogic(
  track: string,
  userCode: string,
  targetCode = ""
): SemanticLogicDiagnosis | null {
  if (!userCode || !userCode.trim()) return null;
  const t = (track || "").toLowerCase();
  if (t === "angular") {
    return diagnoseAngularLogic(userCode, targetCode) ?? diagnoseJsLogic(userCode, targetCode);
  }
  if (t === "js" || t === "javascript") {
    return diagnoseJsLogic(userCode, targetCode);
  }
  if (t === "database" || t === "sql") {
    return diagnoseSqlLogic(userCode, targetCode);
  }
  if (t === "csharp" || t === "c#") {
    return diagnoseCsharpLogic(userCode, targetCode);
  }
  if (t === "css") {
    return diagnoseCssLogic(userCode, targetCode);
  }
  if (t === "html") {
    return diagnoseHtmlLogic(userCode, targetCode);
  }
  return null;
}
