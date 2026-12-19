// Deep semantic logic diagnostics for JavaScript, SQL, and C#.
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

  // 4. Reassigning a const variable
  const constDecl = /\bconst\s+([a-zA-Z_$][\w$]*)\s*=/.exec(clean);
  if (constDecl) {
    const varName = constDecl[1];
    const after = clean.slice(constDecl.index + constDecl[0].length);
    const reassign = new RegExp(`(?:^|[;{\\n\\s])(${varName})\\s*(?:=(?!=)|\\+=|-=|\\*=|\\+\\+|--)`).exec(after);
    if (reassign) {
      const ln = lineOfOffset(clean, constDecl.index + constDecl[0].length + reassign.index + reassign[0].indexOf(varName));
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

  // 5. Array .map() / .filter() block callback missing return
  const cbNoRet = /\.(map|filter)\s*\(\s*(?:\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>\s*\{([^}]*)\}\s*\)/.exec(clean);
  if (cbNoRet && !/\breturn\b/.test(cbNoRet[2])) {
    const ln = lineOfOffset(clean, cbNoRet.index);
    const method = cbNoRet[1];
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

  // 6. Accumulator overwritten inside a loop: sum = item instead of sum += item
  const accDecl = /\b(?:let|var)\s+(sum|total|count|acc|result)\s*=\s*0\b/.exec(clean);
  if (accDecl) {
    const accName = accDecl[1];
    const loopMatch = /\b(?:for|while)\s*\([^)]*\)\s*\{([\s\S]*?)\}/.exec(clean);
    if (loopMatch) {
      const body = loopMatch[1];
      const overwriteRe = new RegExp(`\\b${accName}\\s*=(?!=)\\s*([^;\\n]+)`);
      const ow = overwriteRe.exec(body);
      if (ow && !new RegExp(`\\b${accName}\\b`).test(ow[1])) {
        const ln = lineOfOffset(clean, loopMatch.index + loopMatch[0].indexOf(ow[0]));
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

  // 7. Function uses console.log instead of return when target expects return
  if (/\breturn\b/.test(cleanTarget) && /\bfunction\b/.test(clean) && /\bconsole\.log\b/.test(clean) && !/\breturn\b/.test(clean)) {
    const logMatch = /\bconsole\.log\b/.exec(clean)!;
    const ln = lineOfOffset(clean, logMatch.index);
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

  // 9. while loop whose condition variable is never updated inside body
  const whileMatch = /\bwhile\s*\(\s*([a-zA-Z_$][\w$]*)\s*(?:<|<=|>|>=|!=|!==)\s*[^)]+\)\s*\{([\s\S]*?)\}/.exec(clean);
  if (whileMatch) {
    const condVar = whileMatch[1];
    const body = whileMatch[2];
    const mutates = new RegExp(`\\b${condVar}\\s*(?:\\+\\+|--|=|\\+=|-=|\\*=|/=)|(?:\\+\\+|--)\\s*${condVar}\\b`).test(body);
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

function diagnoseSqlLogic(userCode: string, targetCode: string): SemanticLogicDiagnosis | null {
  const clean = stripStringsAndComments(userCode, true);
  const cleanTarget = stripStringsAndComments(targetCode, true);

  // 1. Aggregate function inside WHERE clause (at the same query level, ignoring subqueries)
  const topLevelClean = stripSqlSubqueries(clean);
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

  // 3. JOIN missing ON/USING condition (excluding CROSS JOIN / NATURAL JOIN)
  const joinMatch = /\b(?:(INNER|LEFT|RIGHT|FULL)\s+(?:OUTER\s+)?)?JOIN\s+([A-Za-z_][\w]*)/i.exec(clean);
  if (joinMatch && !/\b(?:CROSS|NATURAL)\s+JOIN\b/i.test(clean) && !/\b(?:ON|USING)\b/i.test(clean.slice(joinMatch.index))) {
    const ln = lineOfOffset(clean, joinMatch.index);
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

  // 7. ORDER BY direction mismatch vs target
  if (/\bORDER\s+BY\b/i.test(clean) && /\bORDER\s+BY\b/i.test(cleanTarget)) {
    const targetDesc = /\bDESC\b/i.test(cleanTarget);
    const userDesc = /\bDESC\b/i.test(clean);
    if (targetDesc !== userDesc) {
      const ln = lineOfOffset(clean, clean.search(/\bORDER\s+BY\b/i));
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

  // 8. Missing DISTINCT when target expects SELECT DISTINCT
  if (/\bSELECT\s+DISTINCT\b/i.test(cleanTarget) && /\bSELECT\b/i.test(clean) && !/\bDISTINCT\b/i.test(clean)) {
    const ln = lineOfOffset(clean, clean.search(/\bSELECT\b/i));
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

  // 4. Accumulator overwritten inside loop in C#
  const csAcc = /\b(?:int|double|decimal)\s+(sum|total|count)\s*=\s*0(?:\.0)?\s*;/.exec(clean);
  if (csAcc) {
    const accName = csAcc[1];
    const loopMatch = /\b(?:for|foreach|while)\s*\([^)]*\)\s*\{([\s\S]*?)\}/.exec(clean);
    if (loopMatch) {
      const body = loopMatch[1];
      const redecl = new RegExp(`\\b(?:int|double|decimal|var)\\s+${accName}\\s*=`).exec(body);
      if (redecl) {
        const ln = lineOfOffset(clean, loopMatch.index + loopMatch[0].indexOf(redecl[0]));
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
      const ow = new RegExp(`\\b${accName}\\s*=(?!=)\\s*([^;\\n]+)`).exec(body);
      if (ow && !new RegExp(`\\b${accName}\\b`).test(ow[1])) {
        const ln = lineOfOffset(clean, loopMatch.index + loopMatch[0].indexOf(ow[0]));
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

  // 6. Non-void method prints with Console.WriteLine instead of returning
  const methodMatch = /\b(?:public\s+|private\s+)?(?:static\s+)?(int|double|decimal|string|bool)\s+[A-Za-z_]\w*\s*\([^)]*\)\s*\{([\s\S]*?)\}/.exec(clean);
  if (methodMatch && !/\breturn\b/.test(methodMatch[2])) {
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

  return null;
}

export function diagnoseSemanticLogic(
  track: string,
  userCode: string,
  targetCode = ""
): SemanticLogicDiagnosis | null {
  if (!userCode || !userCode.trim()) return null;
  const t = (track || "").toLowerCase();
  if (t === "js" || t === "javascript" || t === "angular") {
    return diagnoseJsLogic(userCode, targetCode);
  }
  if (t === "database" || t === "sql") {
    return diagnoseSqlLogic(userCode, targetCode);
  }
  if (t === "csharp" || t === "c#") {
    return diagnoseCsharpLogic(userCode, targetCode);
  }
  return null;
}
