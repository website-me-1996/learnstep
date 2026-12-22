import type {Lab} from "./engine/practice-catalog";
import type {Step,Pair,Result,SqlCell} from "./lab-model";
type SqlActual={columns:string[];rows:SqlCell[][]};
type SqlExpected={columns?:string[];rows:SqlCell[][]};
const outputName = (step:Step):Pair => step.task || step.title;

export function sqlMismatch(actual:SqlActual, expected:SqlExpected, ordered = false):Pair {
  const columnCount = expected.columns?.length ?? expected.rows[0]?.length;
  if (columnCount !== undefined && actual.columns.length !== columnCount) return [
    "الاستعلام رجّع " + actual.columns.length + " عمود. المطلوب " + columnCount + ". راجع الأعمدة بعد SELECT.",
    "The statement returned " + actual.columns.length + " columns. This task needs " + columnCount + ". Check the SELECT list."
  ];
  if (expected.columns && actual.columns.some((name, index) => name.trim().toLowerCase() !== expected.columns![index].trim().toLowerCase())) return [
    "عدد الأعمدة مناسب. راجع أسماء أعمدة الناتج، ومنها "+actual.columns.find((name,i)=>name.trim().toLowerCase()!==expected.columns![i].trim().toLowerCase())+".",
    "The column count matches. Check the output column names, including "+actual.columns.find((name,i)=>name.trim().toLowerCase()!==expected.columns![i].trim().toLowerCase())+"."
  ];
  if (actual.rows.length !== expected.rows.length) return [
    "ظهر " + actual.rows.length + " صف. المطلوب " + expected.rows.length + ". راجع الصفوف المعروضة والشرط أو الربط المستخدم.",
    "The result contains " + actual.rows.length + " rows. The task needs " + expected.rows.length + ". Check the rows and your condition or join."
  ];
  const equal=(value:SqlCell,target:SqlCell)=>value===target || (typeof value==="number"&&typeof target==="number"&&Number.isFinite(value)&&Number.isFinite(target)&&(!Number.isInteger(value)||!Number.isInteger(target))&&Math.abs(value-target)<=8*Number.EPSILON*Math.max(1,Math.abs(value),Math.abs(target)));
  const matches=(a:SqlCell[],b:SqlCell[])=>a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
  const pending=[...expected.rows];
  for(const [index,row] of actual.rows.entries()){
    const match=ordered?(matches(row,expected.rows[index])?index:-1):pending.findIndex(wanted=>matches(row,wanted));
    if(match>=0){if(!ordered)pending.splice(match,1);continue;}
    if(ordered){
      const column=row.findIndex((v,i)=>!equal(v,expected.rows[index][i]));
      if(column>=0){
        const name=actual.columns[column]||String(column+1);
        return ["راجع الصف "+(index+1)+" والعمود "+name+" في ناتج محاولتك.","Check row "+(index+1)+", column "+name+" in your result."];
      }
    }
    return ["راجع الصف رقم "+(index+1)+" في ناتج محاولتك؛ لا يطابق الصفوف المطلوبة.","Check row "+(index+1)+" in your result; it does not match the required rows."];
  }
  return [
    "عدد الصفوف مناسب. راجع القيم جوّه الجدول وترتيبها لو السؤال طلب ترتيب.",
    "The row count matches. Check the returned values and their order if the task specifies one."
  ];
}

export function consoleMismatch(actual:string, expected:string):Pair {
  const found = actual.split("\n");
  const wanted = expected.split("\n");
  const index = wanted.findIndex((line, i) => line !== found[i]);
  if (!actual && expected) return [
    "البرنامج اشتغل. مكان النتيجة فاضي. راجع هل السطر المطلوب وصل لـ Console.WriteLine أو رجّع القيمة للدالة.",
    "The program ran and produced no output. Check that the requested code reaches Console.WriteLine or returns a value to its caller."
  ];
  if (index < 0) return [
    "القيم الأساسية ظهرت، وفيه سطور زيادة في الناتج.",
    "The required values appeared, followed by extra output lines."
  ];
  return [
    "البرنامج اشتغل. أول اختلاف في سطر الناتج رقم " + (index + 1) + ". راجع القيمة والفواصل مع مدخل الحالة.",
    "The program ran. The first difference is on output line " + (index + 1) + ". Check the value and separators using this case's input."
  ];
}

export function runnerFeedback(kind:string, diagnostic = ""):Pair {
  if (kind === "sql") {
    const missing = /no such (column|table):\s*([^\n]{1,72})/i.exec(diagnostic);
    if (missing) return missing[1].toLowerCase() === "column" ? [
      "SQLite ملقاش العمود " + missing[2] + ". قارن الاسم بعناوين الأعمدة، وراجع اسم الجدول المختصر لو استخدمته.",
      "SQLite could not find column " + missing[2] + ". Check the column headings and any table alias."
    ] : ["SQLite ملقاش جدول " + missing[2] + ". راجع اسمه في جداول التمرين.",
      "SQLite could not find table " + missing[2] + ". Check the exercise tables."];
    if (/constraint/i.test(diagnostic)) return [
      "SQLite رفض التغيير بسبب قيد في الجدول. افتح التفاصيل عشان تحدد العمود أو العلاقة اللي لازم تراجعها.",
      "SQLite rejected the change because of a table constraint. Open the details to find the column or relationship to check."
    ];
    const near = /near "([^"]{1,40})"/i.exec(diagnostic)?.[1];
    if (/syntax|incomplete input/i.test(diagnostic)) return near ? [
      "راجع صياغة SQL عند " + near + " والجزء اللي قبله.",
      "Check the SQL syntax at " + near + " and the part just before it."
    ] : ["راجع نهاية أمر SQL والأقواس والاقتباسات.", "Check how the SQL statement ends, including brackets and quotes."];
    if (/one SQL statement/i.test(diagnostic)) return ["اكتب أمر SQL واحد للخطوة دي.", "Enter one SQL statement for this step."];
  }
  if (kind === "csharp") {
    const first = diagnostic.match(/CS\d{4}/)?.[0];
    if (first === "CS0103") return [
      "المترجم مش لاقي اسم استخدمته. بص على الاسم في أول خطأ وقارنه بالمتغيّرات في الكود المحيط.",
      "The compiler could not find a name you used. Check the first error against names in the surrounding code."
    ];
    if (first === "CS0029" || first === "CS1503") return [
      "نوع القيمة مختلف عن اللي الكود منتظره. راجع قيمة الإسناد أو معامل استدعاء الدالة في السطر المحدد.",
      "The value has a different type from what the code expects. Check the assignment or function argument on the reported line."
    ];
    if (first) return [
      "مترجم C# وقف عند خطأ في الكود. افتح التفاصيل وابدأ بأول سطر مذكور.",
      "The C# compiler found an error. Open the details and start with the first reported line."
    ];
  }
  if (/time limit|مهلة التنفيذ|تجاوز المهلة|مهلة/.test(diagnostic)) return [
    "التشغيل أخد وقت أطول من المهلة المحددة. لو عندك حلقة تأكد أنها بتتوقف، أو جرّب التشغيل تاني.",
    "Execution exceeded the time limit. If your code has a loop, make sure it terminates, then retry."
  ];
  if (/could not start|loading|تحميل|network|fetch|connection/i.test(diagnostic)) return [
    "المشغّل ماقدرش يجهز. كودك محفوظ. جرّب التشغيل مرة تانية بعد ما الاتصال يستقر.",
    "The runner could not start. Your code is saved. Retry once the connection is stable."
  ];
  if (/syntax|unexpected|parse|unterminated/i.test(diagnostic)) return [
    "الخطأ في صياغة الكود (Syntax)، لا في النتيجة بعد. افتح التفاصيل وابدأ بالسطر المذكور لمراجعة الأقواس وعلامات التنصيص والفواصل.",
    "This is a syntax error, not an output mismatch yet. Open the details and start at the reported line to check brackets, quotes, and punctuation."
  ];
  return [
    "توقّف التنفيذ قبل مطابقة النتيجة. افتح التفاصيل لتعرف هل الخطأ في الصياغة أم في النتيجة، وقارن الناتج الحالي بالناتج المتوقع عند توفره.",
    "Execution could not finish with a matching result. Open details to see whether it is a syntax or output issue, and compare your actual output with the expected output when available."
  ];
}

export function practiceGuidance(lab:Lab, step:Step, attempt?:Result|null):[Pair,Pair] {
  const observed = attempt?.error;
  if (observed?.length === 2 && observed.every(Boolean)) {
    const [, detail] = practiceGuidance(lab, step);
    return [observed, [observed[0]+" "+detail[0],observed[1]+" "+detail[1]]];
  }
  const hasPair = (value:unknown): value is Pair => Array.isArray(value) && value.length === 2 && Boolean(value[0]) && Boolean(value[1]);
  if (step.kind === "choice") {
    if (step.id === "review") return [
      hasPair(step.hint) ? step.hint : ["ارجع لنتيجة الخطوة اللي نفّذتها وقارنها بالاختيارات.", "Use the result you produced to compare the options."],
      hasPair(step.detailHint) ? step.detailHint : ["حدّد القيمة أو التغيير اللي السؤال بيسأل عنه من النتيجة الظاهرة.", "Find the value or change the question asks about in the displayed result."]
    ];
    const goalAr = lab?.goal?.[0] || "";
    const goalEn = lab?.goal?.[1] || "";
    const fallbackStage2:Pair = goalAr && goalEn
      ? [
        "راجع هدف التمرين («" + goalAr + "») واستبعد الاختيار اللي بيتعارض معاه.",
        "Re-read the exercise goal (“" + goalEn + "”) and rule out the option that contradicts it."
      ]
      : [
        "اسأل نفسك: أنهي اختيار بيوصف الخطوة المطلوبة مباشرة بدون تغيير حاجة مش مطلوبة؟",
        "Ask which option directly matches the required step without changing something unrelated."
      ];
    return [
      hasPair(step.hint) ? step.hint : outputName(step),
      hasPair(step.detailHint) ? step.detailHint : fallbackStage2
    ];
  }
  if (step.kind === "interact") return [
    hasPair(step.hint) ? step.hint : ["اضغط على العنصر المذكور في السؤال جوّه المعاينة.", "Use the control named in the question inside the preview."],
    hasPair(step.detailHint) ? step.detailHint : ["بعد الضغط، راقب التغيير المطلوب. لو المعاينة قديمة، ارجع راجع خطوة الكود.", "After the action, look for the requested change. Use Previous step to review your code if needed."]
  ];
  const query = step.canonical || (Array.isArray(step.example) ? step.example[1] : step.example) || "";
  let first:Pair|undefined = hasPair(step.hint) ? step.hint : undefined;
  let next:Pair|undefined = hasPair(step.detailHint) ? step.detailHint : undefined;
  if (step.kind === "html") {
    const tag = step.tag || /^<([\w-]+)/.exec(query)?.[1];
    const attribute = step.attribute?.[0] || /^<[^ >]+\s+([\w-]+)(?:=|\s|>)/.exec(query)?.[1];
    if (!first) first = ["ابدأ بكتابة العنصر " + tag + " المطلوب في السؤال.", "Start by writing the " + tag + " element requested in the task."];
    if (!next) next = attribute
      ? ["اكتب الخاصية " + attribute + " داخل وسم الفتح لـ " + tag + " وطابق قيمتها مع المطلوب.", "Add the " + attribute + " attribute inside the opening " + tag + " tag and match its value to the task."]
      : ["اكتب المحتوى المطلوب داخل وسمَي " + tag + " وراجع تطابق النص والوسم.", "Put the requested content inside the " + tag + " tags and verify both tag and text match."];
  }
  if (step.kind === "css") {
    if (!first) first = ["العنصر المستهدف هو " + step.selector + " والخاصية المطلوبة هي " + step.property + ".",
      "The target selector is " + step.selector + " and the property to set is " + step.property + "."];
    if (!next) next = ["اكتب تصريح CSS واحد بالشكل " + step.property + ": <القيمة>; ثم جرّب قبل وبعد في المعاينة.",
      "Write one CSS declaration as " + step.property + ": <value>; then compare Before and After in the preview."];
  }
  if (step.kind === "sql") {
    const clause = query.match(/\b(?:ON CONFLICT|WITH RECURSIVE|LEFT JOIN|INNER JOIN|GROUP BY|ORDER BY|WINDOW|OVER|HAVING|EXISTS|JOIN|CASE|LIMIT|WHERE|CREATE|INSERT|UPDATE|DELETE|SELECT)\b/gi) || [];
    const focus = (clause.find(key => key.toUpperCase() !== "SELECT") || clause[0] || "SQL").toUpperCase();
    const table = step.table || lab.fixture?.tables[0]?.name;
    const tokens = new Set(query.toLowerCase().match(/[a-z_]\w*/g) || []);
    const relevantColumns = [...new Set((lab.fixture?.tables || []).filter(item => !!item.name&&tokens.has(item.name.toLowerCase()))
      .flatMap(item => (item.columns??[]).filter(column => tokens.has(column.toLowerCase()))))].slice(0, 4);
    if (!first) first = ["ركّز على عبارة " + focus + " وبص على أعمدة جدول " + (table || "التمرين") + ".",
      "Focus on the " + focus + " clause and check the columns in " + (table || "the exercise table") + "."];
    if (!next) next = step.cases?.[0]?.params
      ? ["استخدم الوسيط " + Object.keys(step.cases[0].params).join("، ") + " في مكان القيمة المتغيرة بدون علامات تنصيص.",
        "Use " + Object.keys(step.cases[0].params).join(", ") + " for the changing value without quotes."]
      : relevantColumns.length ? [
        "الأعمدة المستخدمة في الخطوة دي هي: " + relevantColumns.join("، ") + " — تأكد من مطابقة الاسم والشرط المطلوب.",
        "The columns used in this step are: " + relevantColumns.join(", ") + " — verify the column names and condition."
      ] : ["راجع عبارة " + focus + " وتأكد من أسماء الأعمدة والصفوف المطلوبة في الجدول.", "Check the " + focus + " clause and verify the required columns and rows."];
  }
  if (step.kind === "js" || step.kind === "angular" || step.kind === "csharp") {
    const term = /\b(addEventListener|Number|querySelector|setAttribute|reduce|map|filter|find|computed|signal|FormControl|FormGroup|Injectable|return|foreach|while|if|class|interface)\b/i.exec(query)?.[1]
      || /\b(textContent|WriteLine|ReadLine)\b/.exec(query)?.[1];
    if (!first && term) first = [
      "ابدأ باستخدام " + term + " مع القيم والمتغيرات المذكورة في السؤال.",
      "Start with " + term + " using the values and names stated in the task."
    ];
    if (step.kind === "csharp" && hasPair(step.detailHint)) {
      next = [
        step.detailHint[0] + (step.template && !step.detailHint[0].includes("كودك هنا") ? " اكتب الجزء اللي مكان علامة «كودك هنا» في الكود المحيط." : ""),
        step.detailHint[1] + (step.template && !/marked edit/i.test(step.detailHint[1]) ? " Fill only the marked edit in the surrounding code." : "")
      ];
    } else if (!next && step.template) {
      next = [
        "اكتب الجزء المطلوب فقط مكان علامة «كودك هنا» في الكود المحيط.",
        "Fill only the marked edit inside the surrounding code."
      ];
    }
  }
  return [first || step.hint || outputName(step), next || step.detailHint || step.hint || outputName(step)];
}

const practiceTrackMap:Record<string,string> = {
  html: "html",
  css: "css",
  js: "js",
  interact: "js",
  sql: "database",
  csharp: "csharp",
  angular: "angular"
};

export function practiceJournalContext(lab:Lab, step:Step, language = "ar", fallbackTrack = "js") {
  const track = practiceTrackMap[step?.kind] || fallbackTrack;
  const concept = Array.isArray(lab?.title) ? (lab.title[language === "en" ? 1 : 0] || lab.title[0]) : lab?.title;
  return {
    track,
    lessonId: "practice-" + lab.id,
    stepId: step.id,
    publicConcept: concept || "",
    activity: step.kind
  };
}

export function classifyPracticeError(step:Step, result:Result|null = {}, rawInput = "") {
  if (step?.kind === "choice") return "concept";
  if (step?.kind === "interact") return "output";
  const diag = String(result?.diagnostic || "");
  const errEn = String(result?.error?.[1] || "");
  if ((typeof rawInput === "string" && !rawInput.trim()) || /Enter the code for this step/i.test(errEn)) return "empty";
  if (/could not start|could not finish|retry once the connection/i.test(errEn)) return "unsupported";
  if (/time limit|did not respond in time/i.test(diag + " " + errEn)) return "limit";
  if (step?.kind === "sql" || result?.evidence?.params) {
    if (/no such (?:column|table)/i.test(diag)) return "name";
    if (/syntax|incomplete input|one SQL statement/i.test(diag)) return "syntax";
    if (/constraint/i.test(diag)) return "output";
    return diag ? "runtime" : "output";
  }
  if (step?.kind === "csharp") {
    if (/\bCS0103\b/.test(diag)) return "name";
    if (/\b(?:CS0029|CS1503)\b/.test(diag)) return "type";
    if (/\b(?:CS1002|CS1026|CS1513|CS1514|CS1010|CS1003)\b/.test(diag)) return "delimiter";
    if (/\bCS\d{4}\b/.test(diag)) return "syntax";
    if (diag) {
      if (/no such (?:column|table)/i.test(diag)) return "name";
      if (/syntax|incomplete/i.test(diag)) return "syntax";
      return "runtime";
    }
    return "output";
  }
  if (step?.kind === "html") {
    if (/missing closing tag|HTML tags and quotes|opening and closing tag/i.test(errEn)) return "delimiter";
    if (/^Start with |attribute.*repeated/i.test(errEn)) return "syntax";
    return "output";
  }
  if (step?.kind === "css") {
    if (/Check the selector/i.test(errEn)) return "scope";
    if (/with a colon before the value|Put .* directly after a number/i.test(errEn)) return "syntax";
    return "output";
  }
  if (step?.kind === "js" || step?.kind === "angular") {
    if (/Check the statement, brackets, and quotes|Check its tags and quotes/i.test(errEn)) return "delimiter";
    return diag ? "runtime" : "output";
  }
  return "output";
}

export function practiceHintStatus(localState:string, enabled:boolean, resolution = "pending") {
  if (!enabled) return { hidden: true, text: null };
  if (localState === "failed") {
    return {
      hidden: false,
      text: [
        "التلميح الجاهز ظاهر هنا. تعذّر تشغيل النموذج المحلي — تقدر تكمل أو توقفه من أيقونة المدرّب.",
        "Showing the built-in hint. The local model could not start — you can retry or turn it off from the coach button."
      ]
    };
  }
  if (resolution === "local") {
    return {
      hidden: false,
      text: ["تلميح مختار بالنموذج المحلي", "Hint selected by the local model"]
    };
  }
  if (resolution === "fallback") return { hidden: true, text: null };
  if (localState === "ready") {
    return {
      hidden: false,
      text: ["المدرّب المحلي بيراجع الخطوة…", "The local coach is reviewing this step…"]
    };
  }
  if (localState === "loading" || localState === "standby") {
    return {
      hidden: false,
      text: ["النموذج المحلي بيتجهّز. تقدر تستخدم التلميح الظاهر.", "The local model is getting ready. You can use the hint shown above."]
    };
  }
  return { hidden: true, text: null };
}
