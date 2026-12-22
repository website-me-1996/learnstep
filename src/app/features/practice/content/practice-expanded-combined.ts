// @ts-nocheck — Verbatim practice content migrated from root.
import { sameText } from "./practice-exercise.ts";

const contexts = [
  ["library", ["المكتبة", "Library"], "LibraryBooks", "Shelves", "Copies", ["HTML Starter", "SQL Notes", "Patterns", "Cairo Guide"], ["Web", "Reference"], [2, 7, 1, 5]],
  ["shop", ["المتجر", "Shop"], "Items", "Categories", "Price", ["Pen", "Notebook", "Bag", "Bottle"], ["Stationery", "Travel"], [10, 25, 70, 40]],
  ["workshop", ["الورش", "Workshops"], "Sessions", "Rooms", "Seats", ["HTML Lab", "SQL Lab", "CSS Lab", "CSharp Lab"], ["East", "West"], [8, 21, 13, 6]],
  ["course", ["الدورات", "Courses"], "Learners", "Cohorts", "Score", ["Nour", "Mariam", "Ali", "Hana"], ["Morning", "Evening"], [72, 91, 85, 64]],
  ["dispatch", ["الشحن", "Dispatch"], "Parcels", "Routes", "Weight", ["Parcel A", "Parcel B", "Parcel C", "Parcel D"], ["Local", "Regional"], [3, 9, 5, 6]],
  ["team", ["المهام", "Tasks"], "WorkItems", "Lists", "Minutes", ["Review", "Draft", "Test", "Plan"], ["Today", "Later"], [15, 35, 20, 10]],
  ["garden", ["المشتل", "Plant nursery"], "Plants", "Beds", "Stock", ["Basil", "Mint", "Thyme", "Ivy"], ["Shade", "Sun"], [12, 4, 8, 2]],
  ["cinema", ["السينما", "Cinema"], "Screenings", "Halls", "Bookings", ["River", "Orbit", "Forest", "Moon"], ["Small", "Main"], [24, 42, 18, 32]],
  ["music", ["المكتبة الموسيقية", "Music library"], "Tracks", "Playlists", "Seconds", ["Intro", "Bridge", "Finale", "Encore"], ["Practice", "Show"], [95, 145, 185, 110]],
  ["studio", ["الاستوديو", "Studio"], "Prints", "Albums", "Pages", ["Cairo", "Aswan", "Alexandria", "Suez"], ["Cities", "Coast"], [14, 6, 21, 8]],
  ["league", ["الدوري", "League"], "Teams", "Divisions", "Points", ["Falcons", "Rovers", "Stars", "Waves"], ["North", "South"], [18, 12, 21, 8]]
];

function createFixture([id, name, table, groups, metric, labels, groupNames, values], index) {
  const groupRows = groupNames.map((group, i) => [i + 1, group]);
  const rows = labels.map((label, i) => [i + 1, label, i === 3 ? null : i === 1 ? 2 : 1, values[i]]);
  return {
    id, name, table, groups, metric, index, rows, labels, values, groupRows,
    fixture: {
      tables: [
        { name: groups, columns: ["Id", "Name"], definition: "Id INTEGER PRIMARY KEY, Name TEXT NOT NULL", rows: groupRows },
        { name: table, columns: ["Id", "Label", "GroupId", metric], definition: "Id INTEGER PRIMARY KEY, Label TEXT NOT NULL, GroupId INTEGER REFERENCES " + groups + "(Id), " + metric + " INTEGER NOT NULL", rows }
      ]
    }
  };
}

function planStep(action, direction, parameter) {
  const toSql = direction === "write";
  const options = [
    ["C# يجهّز المدخل وSQLite تستخدمه كوسيط", "C# prepares input and SQLite binds it as a parameter"],
    ["SQLite تطلّع الصفوف وC# يحوّلها لعرض مقروء", "SQLite returns rows and C# formats them for display"]
  ];
  return {
    id: "plan", kind: "choice",
    title: ["حدّد اتجاه البيانات", "Trace the direction of the data"],
    task: [action[0] + " البيانات هتمشي إزاي بين C# وSQLite؟", action[1] + " How does the data move between C# and SQLite?"],
    options,
    correct: toSql ? 0 : 1,
    hint: toSql
      ? ["الخطوة دي بتستخدم الوسيط " + parameter + "، فكر مين اللي بيبعته للتاني.", "This task relies on the " + parameter + " parameter — think which side sends it to the other."]
      : ["هل البرنامج بيبعت مدخل لقاعدة البيانات، ولا بيستقبل صفوف نتائج ويعرضها؟", "Does the program send an input value into the query, or receive rows and format them?"],
    detailHint: toSql
      ? ["لما يبقى فيه وسيط مدخل مثل " + parameter + "، يبقى برنامج التطبيق هو اللي بيجهّز القيمة ويمرّرها لقاعدة البيانات.", "Whenever a task binds an input parameter like " + parameter + ", application code prepares the value for the database."]
      : ["في التقرير ده الاستعلام بيشتغل الأول ويطلّع صفوف، وبعدين كود العرض بيقرأ كل صف وينسّقه سطرًا سطرًا.", "In this report the query runs first to produce rows, and application code then formats each row line by line."]
  };
}

const readLabel = 'string raw = Console.ReadLine() ?? "";';
const formatRows = "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] fields = line.Split('|');\n    {{edit}}\n}";
const joinText = (context, action) => [context.name[0] + " · " + action[0], context.name[1] + " · " + action[1]];

function combinedLab(context, { id, topic, level, title, query, csharp }) {
  const bridge = { query: "query", ...csharp.bridge };
  const toSql = bridge.direction === "write";
  return {
    id: "bridge-" + context.id + "-" + id, topic, level, title: joinText(context, title),
    goal: query.task,
    sketch: toSql
      ? [["طبقة أولى", "First layer"], ["وسيط الربط", "Bridge value"], ["طبقة ثانية", "Second layer"]]
      : [["مصدر البيانات", "Data source"], ["نتيجة الاستعلام", "Query output"], ["التنسيق", "Formatting"]],
    fixture: context.fixture,
    steps: [
      { ...planStep(query.task, bridge.direction, bridge.parameter || ""), table: context.table },
      {
        id: "query", kind: "sql", table: context.table,
        title: ["اكتب خطوة SQLite", "Write the SQLite step"],
        ...query
      },
      {
        id: "format", kind: "csharp",
        title: toSql ? ["جهّز الوسيط في C#", "Prepare the parameter with C#"] : ["حوّل الصفوف في C#", "Transform the rows in C#"],
        ...csharp,
        bridge
      }
    ]
  };
}

function parameterLab(context, { id, topic, level, title, parameter, sql, sqlTask, sqlHint, sqlDetail, verify, buildRows, prepare, output, csHint, csDetail }) {
  const cases = prepare.samples.map(([input, value]) => ({
    input,
    output: String(value),
    rows: buildRows(value),
    params: { [parameter]: value }
  }));
  return combinedLab(context, {
    id, topic, level, title,
    query: { task: sqlTask, example: sql, cases, verify, hint: sqlHint, detailHint: sqlDetail },
    csharp: {
      task: output,
      template: prepare.template || readLabel + "\n{{edit}}",
      example: prepare.example,
      cases,
      hint: csHint,
      detailHint: csDetail,
      bridge: { direction: "write", parameter }
    }
  });
}

function lookup(context) {
  const { table, metric, rows, labels, index } = context;
  const fold = index % 3 === 0;
  const transform = fold ? ".Trim().ToLowerInvariant()" : ".Trim()";
  const expr = fold ? "LOWER(Label)" : "Label";
  return parameterLab(context, {
    id: "lookup", topic: "combined-input", level: "beginner",
    title: fold ? ["بحث يتجاهل فراغات الأطراف وحالة الحروف", "Trim and normalize a lookup"] : ["مرّر اسمًا منظّفًا للبحث", "Pass a trimmed lookup value"],
    parameter: "@label",
    sql: "SELECT Label, " + metric + " FROM " + table + " WHERE " + expr + " = @label;",
    sqlTask: [
      "من جدول " + table + "، اعرض العمودين Label و" + metric + " للصف اللي " + expr + " فيه يساوي الوسيط @label.",
      "From table " + table + ", return columns Label and " + metric + " for the row where " + expr + " equals @label."
    ],
    sqlHint: [
      "اختار Label و" + metric + " من " + table + " واستخدم @label في شرط WHERE بدون علامات تنصيص.",
      "Select Label and " + metric + " from " + table + " and compare " + expr + " to @label without quotes."
    ],
    sqlDetail: [
      fold
        ? "غلّف عمود Label بدالة LOWER(...) داخل WHERE، وقارن الناتج بـ @label."
        : "في WHERE اكتب مقارنة Label بـ @label مباشرة باستخدام علامة =.",
      fold
        ? "Wrap Label inside LOWER(...) in WHERE and compare it to @label."
        : "In WHERE, compare Label directly to @label using =."
    ],
    buildRows: value => rows.filter(([, label]) => (fold ? label.toLowerCase() : label) === value).map(([, label, , count]) => [label, count]),
    prepare: {
      example: "Console.WriteLine(raw" + transform + ");",
      samples: labels.slice(0, 2).map(label => [" " + (fold ? label.toUpperCase() : label) + "  ", fold ? label.toLowerCase() : label])
    },
    output: fold
      ? ["المتغيّر raw جاهز. نظّف مسافات الأطراف بـ Trim()، حوّل الحروف لصغيرة بـ ToLowerInvariant()، واطبع النتيجة.", "raw is ready. Strip outer spaces with Trim(), lowercase with ToLowerInvariant(), and print the result."]
      : ["المتغيّر raw جاهز. اطبعه بعد Trim() لإزالة مسافات الأطراف فقط مع بقاء المسافات الداخلية.", "raw is ready. Print it after Trim() to strip outer spaces while keeping inner spaces."],
    csHint: fold
      ? ["اربط Trim() ثم ToLowerInvariant() على المتغيّر raw قبل الطباعة.", "Chain Trim() then ToLowerInvariant() on raw before printing."]
      : ["دالة Trim() بتشيل المسافات من البداية والنهاية فقط.", "Trim() removes whitespace only from the start and end."],
    csDetail: fold
      ? ["استدعِ Trim() الأول وبعدها ToLowerInvariant() على raw داخل Console.WriteLine.", "Apply Trim() followed by ToLowerInvariant() to raw inside Console.WriteLine."]
      : ["مرّر ناتج استدعاء Trim() على raw مباشرة إلى Console.WriteLine.", "Pass the result of calling Trim() on raw directly into Console.WriteLine."]
  });
}

const thresholds = [
  {
    expression: "value", input: n => String(n),
    task: ["المتغيّران raw وvalue (عدد صحيح جاهز من raw) جاهزان. اطبع value باستخدام Console.WriteLine.", "raw and value (already parsed as an int) are ready. Print value using Console.WriteLine."],
    hint: ["التحويل int.Parse جاهز بالفعل في المتغيّر value؛ اطبع قيمته مباشرة.", "int.Parse is already done into value; print it directly."],
    detail: ["مرّر المتغيّر value داخل Console.WriteLine من غير تعديل إضافي.", "Pass value directly into Console.WriteLine with no extra math."]
  },
  {
    expression: "Math.Abs(value)", input: n => String(-n),
    task: ["المتغيّر value (عدد صحيح) جاهز وقد يكون سالبًا. اطبع قيمته المطلقة الموجبة باستخدام Math.Abs.", "value (an int) is ready and may be negative. Print its absolute value using Math.Abs."],
    hint: ["دالة Math.Abs بتحوّل العدد السالب لموجب وتسيب الموجب زي ما هو.", "Math.Abs turns negative integers positive and leaves positive ones unchanged."],
    detail: ["مرّر value داخل Math.Abs ثم اطبع النتيجة بـ Console.WriteLine.", "Call Math.Abs with value and print the result via Console.WriteLine."]
  },
  {
    expression: "value / 2", input: n => String(n * 2),
    task: ["المتغيّر value جاهز ويمثّل ضعف الحد المطلوب. اقسمه قسمة صحيحة على 2 واطبع الناتج.", "value is ready and holds twice the required limit. Integer-divide it by 2 and print the result."],
    hint: ["اقسم value على 2 باستخدام معامل القسمة /.", "Divide value by 2 using the / operator."],
    detail: ["مرّر ناتج قسمة value على 2 داخل Console.WriteLine.", "Pass value divided by 2 into Console.WriteLine."]
  },
  {
    expression: "value + 1", input: n => String(n - 1),
    task: ["المتغيّر value جاهز. اجمع عليه 1 واطبع الناتج باستخدام Console.WriteLine.", "value is ready. Add 1 to it and print the result using Console.WriteLine."],
    hint: ["استخدم معامل الجمع + مع value والرقم 1.", "Add 1 to value using the + operator."],
    detail: ["مرّر مجموع value و1 داخل Console.WriteLine.", "Pass value plus 1 into Console.WriteLine."]
  }
];

function filterByMetric(context) {
  const { metric, table, values, rows, index } = context;
  const normalize = thresholds[index % thresholds.length];
  const below = index % 2 !== 0;
  const sign = below ? "<=" : ">=";
  return parameterLab(context, {
    id: "filter", topic: "combined-input", level: "intermediate",
    title: below ? ["عرض القيم لحد حد أقصى", "Filter values at or below a limit"] : ["عرض القيم من حد أدنى", "Filter values at or above a limit"],
    parameter: "@limit",
    sql: "SELECT Label, " + metric + " FROM " + table + " WHERE " + metric + " " + sign + " CAST(@limit AS INTEGER);",
    sqlTask: [
      "من جدول " + table + "، اعرض العمودين Label و" + metric + " لما " + metric + " " + sign + " قيمة @limit محوّلة لعدد صحيح بـ CAST(@limit AS INTEGER).",
      "From table " + table + ", return Label and " + metric + " where " + metric + " " + sign + " CAST(@limit AS INTEGER)."
    ],
    sqlHint: [
      "استخدم معامل المقارنة " + sign + " بين العمود " + metric + " والوسيط @limit بعد تحويله إلى INTEGER.",
      "Compare " + metric + " with " + sign + " against @limit cast to INTEGER."
    ],
    sqlDetail: [
      "تأكد من استخدام الصيغة CAST(@limit AS INTEGER) في شرط WHERE داخل " + table + ".",
      "Use CAST(@limit AS INTEGER) on the right side of WHERE in " + table + "."
    ],
    buildRows: limit => rows.filter(row => below ? row[3] <= limit : row[3] >= limit).map(([, label, , value]) => [label, value]),
    prepare: {
      template: readLabel + "\nint value = int.Parse(raw);\n{{edit}}",
      example: "Console.WriteLine(" + normalize.expression + ");",
      samples: values.slice(0, 2).map(value => [normalize.input(value), value])
    },
    output: normalize.task,
    csHint: normalize.hint,
    csDetail: normalize.detail
  });
}

function reportLab(context, { id, topic, level, title, sql, sqlTask, sqlHint, sqlDetail, samples, format, example, csharpTask, csHint, csDetail }) {
  const cases = samples.map(sample => ({ ...sample, output: sample.rows.map(format).join("\n") }));
  return combinedLab(context, {
    id, topic, level, title,
    query: { task: sqlTask, example: sql, ordered: true, cases, hint: sqlHint, detailHint: sqlDetail },
    csharp: { task: csharpTask, template: formatRows, example, cases, hint: csHint, detailHint: csDetail, bridge: { direction: "read" } }
  });
}

function directory(context) {
  const { table, groups, rows, groupRows, index } = context;
  const keep = index % 2 === 0;
  const joinType = keep ? "LEFT JOIN" : "INNER JOIN";
  const start = keep ? 0 : 1;
  return reportLab(context, {
    id: "directory", topic: "combined-relations", level: "intermediate",
    title: keep ? ["دليل يحتفظ بعناصر بدون مجموعة", "Build a directory that keeps unassigned items"] : ["اعرض العناصر المرتبطة بكل مجموعة", "Build a directory of assigned items"],
    sql: "SELECT e.Label, g.Name FROM " + table + " e " + (keep ? "LEFT " : "") + "JOIN " + groups + " g ON e.GroupId = g.Id WHERE e.Id > @after ORDER BY e.Id;",
    sqlTask: [
      "اربط جدول " + table + " (باسم مستعار e) مع جدول " + groups + " (باسم مستعار g) عبر " + joinType + " بشرط e.GroupId = g.Id. اعرض e.Label وg.Name للصفوف اللي e.Id > @after، ورتّب حسب e.Id.",
      "Join table " + table + " (alias e) with " + groups + " (alias g) using " + joinType + " on e.GroupId = g.Id. Return e.Label and g.Name where e.Id > @after, ordered by e.Id."
    ],
    sqlHint: [
      "الجدول الأساسي هو " + table + " e وجدول المجموعات هو " + groups + " g؛ اربطهما بـ " + joinType + ".",
      "Start from " + table + " e and join " + groups + " g using " + joinType + "."
    ],
    sqlDetail: [
      keep
        ? "LEFT JOIN بتحتفظ بصفوف " + table + " حتى لو GroupId فيها NULL، وبعدين فلتر بـ WHERE e.Id > @after ورتّب ORDER BY e.Id."
        : "INNER JOIN بتعرض فقط الصفوف المطابقة بين " + table + " و" + groups + "، ثم WHERE e.Id > @after وORDER BY e.Id.",
      keep
        ? "LEFT JOIN keeps rows from " + table + " even when GroupId is NULL; follow with WHERE e.Id > @after and ORDER BY e.Id."
        : "INNER JOIN returns only matched rows between " + table + " and " + groups + "; follow with WHERE e.Id > @after and ORDER BY e.Id."
    ],
    samples: [start, 2].map(after => ({
      params: { "@after": after },
      rows: rows.filter(([id, , group]) => id > after && (keep || group !== null))
        .map(([, label, group]) => [label, group === null ? null : groupRows[group - 1][1]])
    })),
    format: ([label, group]) => label + " → " + (group || "Unassigned"),
    example: 'Console.WriteLine(fields[0] + " → " + (fields[1] == "" ? "Unassigned" : fields[1]));',
    csharpTask: [
      'المصفوفة fields جاهزة لكل صف: fields[0] هو Label وfields[1] هو Name. اطبع "Label → Group"، واستخدم "Unassigned" لو fields[1] فاضية ("").',
      'fields is ready per row: fields[0] is Label and fields[1] is Name. Print "Label → Group", substituting "Unassigned" when fields[1] is "".'
    ],
    csHint: [
      "استخدم سهم → بين مسافات، واختبر fields[1] == \"\" بتعبير شرطي.",
      "Place spaces around the → arrow and check fields[1] == \"\" with a ternary."
    ],
    csDetail: [
      "اجمع fields[0] ثم \" → \" ثم التعبير الشرطي الذي يختار \"Unassigned\" لو fields[1] فاضية وإلا fields[1].",
      "Concatenate fields[0], \" → \", and a ternary returning \"Unassigned\" when fields[1] is empty or fields[1] otherwise."
    ]
  });
}

const aggregates = [
  { sql: "SUM", apply: values => values.reduce((sum, value) => sum + value, 0), label: ["المجموع", "sum"] },
  { sql: "MAX", apply: values => Math.max(...values), label: ["أكبر قيمة", "maximum"] },
  { sql: "MIN", apply: values => Math.min(...values), label: ["أصغر قيمة", "minimum"] },
  { sql: "COUNT", apply: values => values.length, label: ["العدد", "count"] }
];

function groupTotals(context) {
  const { table, groups, metric, rows, groupRows, values, index } = context;
  const aggregate = aggregates[index % aggregates.length];
  const threshold = aggregate.sql === "COUNT" ? 2 : values[1];
  return reportLab(context, {
    id: "totals", topic: "combined-reports", level: "intermediate",
    title: ["حالة كل مجموعة حسب " + aggregate.label[0], "Label each group using its " + aggregate.label[1]],
    sql: "SELECT g.Name, " + aggregate.sql + "(e." + metric + ") FROM " + groups + " g JOIN " + table + " e ON e.GroupId = g.Id WHERE e.Id >= @start GROUP BY g.Id, g.Name ORDER BY g.Id;",
    sqlTask: [
      "اربط جدول " + groups + " (اسم مستعار g) بجدول " + table + " (اسم مستعار e) بشرط e.GroupId = g.Id. اعرض g.Name و" + aggregate.sql + "(e." + metric + ") للصفوف اللي e.Id >= @start، وجمّع بـ GROUP BY g.Id, g.Name، ورتّب حسب g.Id.",
      "Join " + groups + " (alias g) to " + table + " (alias e) on e.GroupId = g.Id. Return g.Name and " + aggregate.sql + "(e." + metric + ") for rows with e.Id >= @start, GROUP BY g.Id, g.Name, and ORDER BY g.Id."
    ],
    sqlHint: [
      "رتّب الجملة: FROM " + groups + " g JOIN " + table + " e، ثم WHERE e.Id >= @start، ثم GROUP BY، ثم ORDER BY g.Id.",
      "Structure the query as FROM " + groups + " g JOIN " + table + " e, WHERE e.Id >= @start, GROUP BY, then ORDER BY g.Id."
    ],
    sqlDetail: [
      "دالة التجميع المطلوبة هي " + aggregate.sql + "(e." + metric + ") مع التجميع على g.Id وg.Name.",
      "Use aggregate function " + aggregate.sql + "(e." + metric + ") and group by both g.Id and g.Name."
    ],
    samples: [1, 2].map((start, idx) => {
      const dropGroup2 = idx === 1 && aggregate.sql !== "COUNT";
      const adjustedRows = dropGroup2
        ? rows.map(row => row[0] === 2 ? [row[0], row[1], row[2], 0] : row)
        : rows;
      return {
        params: { "@start": start },
        setup: dropGroup2 ? "UPDATE " + table + " SET " + metric + " = 0 WHERE Id = 2;" : undefined,
        rows: groupRows.map(([group, name]) => [name, aggregate.apply(adjustedRows.filter(row => row[0] >= start && row[2] === group).map(row => row[3]))])
      };
    }),
    format: ([name, value]) => name + ": " + (value >= threshold ? "Target" : "Pending"),
    example: 'Console.WriteLine(fields[0] + ": " + (int.Parse(fields[1]) >= ' + threshold + ' ? "Target" : "Pending"));',
    csharpTask: [
      "المصفوفة fields جاهزة: fields[0] اسم المجموعة وfields[1] القيمة كنص. اطبع الاسم ثم \": \" ثم \"Target\" لو int.Parse(fields[1]) >= " + threshold + " وإلا \"Pending\".",
      "fields is ready: fields[0] is group name and fields[1] is the numeric value as text. Print name, \": \", then \"Target\" if int.Parse(fields[1]) >= " + threshold + ", else \"Pending\"."
    ],
    csHint: [
      "حوّل fields[1] لعدد صحيح بـ int.Parse قبل ما تقارنها بـ " + threshold + ".",
      "Parse fields[1] with int.Parse before comparing it against " + threshold + "."
    ],
    csDetail: [
      "ادمج fields[0] مع \": \" ثم تعبير شرطي يختار \"Target\" عند >= " + threshold + " وإلا \"Pending\" داخل Console.WriteLine.",
      "Print fields[0] plus \": \" plus a ternary yielding \"Target\" at >= " + threshold + " or \"Pending\" otherwise."
    ]
  });
}

function writeRecord(context) {
  const { table, metric, rows, index } = context;
  const verify = "SELECT Id, Label, " + metric + " FROM " + table + " ORDER BY Id;";
  const existing = rows.map(([id, label, , count]) => [id, label, count]);
  if (index % 3 === 0) {
    return parameterLab(context, {
      id: "insert", topic: "combined-writes", level: "intermediate", title: ["سجّل اسمًا جديدًا من C#", "Insert a new item from C#"],
      parameter: "@label", verify,
      sql: "INSERT INTO " + table + "(Label, GroupId, " + metric + ") VALUES (@label, 1, 0);",
      sqlTask: [
        "أضف صفًا جديدًا إلى جدول " + table + " بحيث Label = @label وGroupId = 1 و" + metric + " = 0.",
        "Insert a new row into " + table + " with Label = @label, GroupId = 1, and " + metric + " = 0."
      ],
      sqlHint: [
        "اذكر الأعمدة الثلاثة (Label, GroupId, " + metric + ") بعد اسم الجدول " + table + ".",
        "List the three columns (Label, GroupId, " + metric + ") after INSERT INTO " + table + "."
      ],
      sqlDetail: [
        "بعد VALUES حط القيم بنفس الترتيب: @label بدون علامات تنصيص، ثم 1، ثم 0.",
        "After VALUES supply them in order: unquoted @label, then 1, then 0."
      ],
      buildRows: label => [...existing, [5, label, 0]],
      prepare: { example: "Console.WriteLine(raw.Trim());", samples: [["  New item ", "New item"], [" O'Neil ", "O'Neil"]] },
      output: ["المتغيّر raw جاهز. شيل الفراغات من طرفي raw بـ Trim() واطبع الاسم (مع إبقاء أي علامة اقتباس داخل الاسم).", "raw is ready. Trim outer whitespace with Trim() and print the name (keep internal apostrophes)."],
      csHint: ["دالة Trim() بتشيل مسافات الأطراف فقط وبتحافظ على O'Neil.", "Trim() removes only outer spaces and preserves O'Neil."],
      csDetail: ["مرّر ناتج استدعاء Trim() على raw داخل Console.WriteLine.", "Pass raw trimmed with Trim() into Console.WriteLine."]
    });
  }
  if (index % 3 === 1) {
    return parameterLab(context, {
      id: "update", topic: "combined-writes", level: "advanced", title: ["حدّث قيمة مع منع السالب", "Update a value without allowing negatives"],
      parameter: "@value", verify,
      sql: "UPDATE " + table + " SET " + metric + " = CAST(@value AS INTEGER) WHERE Id = 2;",
      sqlTask: [
        "في جدول " + table + "، عدّل عمود " + metric + " للصف اللي Id = 2 بحيث ياخد CAST(@value AS INTEGER).",
        "In table " + table + ", update " + metric + " for row Id = 2 to CAST(@value AS INTEGER)."
      ],
      sqlHint: [
        "استخدم UPDATE " + table + " SET ... WHERE Id = 2 علشان ما تغيّرش كل الصفوف.",
        "Use UPDATE " + table + " SET ... WHERE Id = 2 so only row 2 changes."
      ],
      sqlDetail: [
        "حط القيمة الجديدة على يمين = كـ CAST(@value AS INTEGER).",
        "Assign CAST(@value AS INTEGER) to " + metric + " in the SET clause."
      ],
      buildRows: value => existing.map(([id, label, count]) => [id, label, id === 2 ? value : count]),
      prepare: { example: "Console.WriteLine(Math.Max(0, int.Parse(raw)));", samples: [["-7", 0], [" 31 ", 31]] },
      output: ["المتغيّر raw جاهز. حوّله لعدد صحيح بـ int.Parse، واطبع الأكبر بينه وبين 0 باستخدام Math.Max لمنع القيم السالبة.", "raw is ready. Parse it with int.Parse and print the greater of that value and 0 using Math.Max."],
      csHint: ["Math.Max(0, n) بترجّع 0 لو n سالبة وبترجّع n لو صفر أو موجبة.", "Math.Max(0, n) clamps negative numbers up to 0."],
      csDetail: ["مرّر 0 وint.Parse(raw) كوسيطين إلى Math.Max ثم اطبع النتيجة بـ Console.WriteLine.", "Pass 0 and int.Parse(raw) to Math.Max inside Console.WriteLine."]
    });
  }
  return parameterLab(context, {
    id: "remove", topic: "combined-writes", level: "advanced", title: ["احذف سجلًا محدّدًا بمعرّف مكتوب", "Delete one item using a typed ID"],
    parameter: "@id", verify,
    sql: "DELETE FROM " + table + " WHERE Id = CAST(@id AS INTEGER);",
    sqlTask: [
      "احذف من جدول " + table + " الصف اللي Id عنده يساوي CAST(@id AS INTEGER).",
      "Delete from " + table + " the row whose Id equals CAST(@id AS INTEGER)."
    ],
    sqlHint: [
      "ابدأ بـ DELETE FROM " + table + " ولازم تضيف شرط WHERE علشان تحذف صفًا واحدًا فقط.",
      "Start with DELETE FROM " + table + " and include WHERE so only one row is deleted."
    ],
    sqlDetail: [
      "قارن عمود Id بالقيمة CAST(@id AS INTEGER) في شرط WHERE.",
      "Compare Id against CAST(@id AS INTEGER) inside the WHERE clause."
    ],
    buildRows: id => existing.filter(row => row[0] !== id),
    prepare: { example: "Console.WriteLine(int.Parse(raw));", samples: [[" 002 ", 2], ["004", 4]] },
    output: ["المتغيّر raw جاهز وفيه مسافات أو أصفار على الشمال. حوّله لعدد صحيح بـ int.Parse واطبعه.", "raw is ready with spaces or leading zeros. Parse it as an int with int.Parse and print it."],
    csHint: ["int.Parse بتتجاهل المسافات والأصفار البادئة تلقائيًا وبتطلع الرقم الصحيح.", "int.Parse automatically ignores outer spaces and leading zeros."],
    csDetail: ["مرّر int.Parse(raw) مباشرة داخل Console.WriteLine.", "Pass int.Parse(raw) straight into Console.WriteLine."]
  });
}

function analyticQuery(context) {
  const { table, metric, index } = context;
  const base = "SELECT Label, " + metric + " FROM " + table;
  const total = rows => rows.reduce((sum, row) => sum + row[3], 0);
  const pair = ([, label, , value]) => [label, value];
  const ordered = rows => rows.slice().sort((a, b) => b[3] - a[3] || a[0] - b[0]);
  const specs = [
    ["أعلى قيمتين", "Two largest values", base + " ORDER BY " + metric + " DESC, Id LIMIT 2;", rows => ordered(rows).slice(0, 2).map(pair),
      ["رتّب تنازليًا بـ " + metric + " DESC ثم Id، وخذ صفّين فقط بـ LIMIT 2.", "Order by " + metric + " DESC, Id and cap at LIMIT 2."],
      ["الترتيب الثانوي Id بيفك التعادل لما تتساوى قيمتان.", "The secondary Id sort breaks ties deterministically."]],
    ["قيم أعلى من المتوسط", "Above-average values", base + " WHERE " + metric + " > (SELECT AVG(" + metric + ") FROM " + table + ") ORDER BY Id;", rows => rows.filter(row => row[3] > total(rows) / rows.length).map(pair),
      ["استخدم استعلامًا فرعيًا يحسب AVG(" + metric + ") من " + table + " داخل شرط WHERE.", "Use a subquery computing AVG(" + metric + ") from " + table + " inside WHERE."],
      ["قارن " + metric + " بعلامة > مع نتيجة الاستعلام الفرعي ثم ORDER BY Id.", "Compare " + metric + " > (subquery), then finish with ORDER BY Id."]],
    ["ترتيب كل عنصر حسب قيمته", "Rank each item by value", "SELECT Label, ROW_NUMBER() OVER (ORDER BY " + metric + " DESC, Id) FROM " + table + " ORDER BY Id;", rows => rows.map(row => [row[1], ordered(rows).findIndex(other => other[0] === row[0]) + 1]),
      ["استخدم دالة النافذة ROW_NUMBER() OVER (ORDER BY " + metric + " DESC, Id).", "Use the window function ROW_NUMBER() OVER (ORDER BY " + metric + " DESC, Id)."],
      ["سيب ORDER BY Id في نهاية الاستعلام علشان ترتيب العرض النهائي يبقى حسب Id.", "Keep ORDER BY Id at the end so the final output rows follow Id order."]],
    ["مجموع تراكمي", "Running totals", "SELECT Label, SUM(" + metric + ") OVER (ORDER BY Id ROWS UNBOUNDED PRECEDING) FROM " + table + " ORDER BY Id;", rows => rows.map((row, i) => [row[1], total(rows.slice(0, i + 1))]),
      ["استخدم SUM(" + metric + ") كدالة نافذة بـ OVER (ORDER BY Id ...).", "Use SUM(" + metric + ") as a window function with OVER (ORDER BY Id ...)."],
      ["أضف ROWS UNBOUNDED PRECEDING داخل OVER علشان تجمع من أول صف لحد الصف الحالي.", "Include ROWS UNBOUNDED PRECEDING inside OVER to accumulate from the first row through the current row."]],
    ["القيمة السابقة لكل عنصر", "Previous values for each item", "SELECT Label, LAG(" + metric + ", 1, 0) OVER (ORDER BY Id) FROM " + table + " ORDER BY Id;", rows => rows.map((row, i) => [row[1], i ? rows[i - 1][3] : 0]),
      ["دالة LAG بتقرأ قيمة الصف السابق؛ مرّر لها (" + metric + ", 1, 0).", "LAG reads the previous row's value; pass (" + metric + ", 1, 0)."],
      ["الوسيط الثالث 0 هو القيمة البديلة لأول صف لأن مفيش صف قبله.", "The third argument 0 supplies the fallback for the very first row."]],
    ["العناصر اللي لسه من غير مجموعة", "Items without a group", base + " WHERE GroupId IS NULL ORDER BY Id;", rows => rows.filter(row => row[2] === null).map(pair),
      ["في SQL بنختبر القيمة الفارغة بـ IS NULL مش = NULL.", "In SQL test missing values with IS NULL, never = NULL."],
      ["اكتب WHERE GroupId IS NULL وبعدها ORDER BY Id.", "Write WHERE GroupId IS NULL followed by ORDER BY Id."]],
    ["أقل قيمة في كل مجموعة", "Minimum value per group", "SELECT Label, MIN(" + metric + ") OVER (PARTITION BY GroupId) FROM " + table + " ORDER BY Id;", rows => rows.map(row => [row[1], Math.min(...rows.filter(other => other[2] === row[2]).map(other => other[3]))]),
      ["استخدم MIN(" + metric + ") OVER مع تقسيم PARTITION BY GroupId.", "Use MIN(" + metric + ") OVER with PARTITION BY GroupId."],
      ["على عكس GROUP BY، دالة النافذة بتحتفظ بكل الصفوف الأصلية وبتعرض أقل قيمة للمجموعة جنب كل صف.", "Unlike GROUP BY, a window function preserves every row while showing its group's minimum."]],
    ["فرق كل قيمة عن أعلى قيمة", "Difference from the maximum", "SELECT Label, MAX(" + metric + ") OVER () - " + metric + " FROM " + table + " ORDER BY Id;", rows => rows.map(row => [row[1], Math.max(...rows.map(other => other[3])) - row[3]]),
      ["دالة MAX(" + metric + ") OVER () بتحسب أعلى قيمة في الجدول كله من غير ما تدمج الصفوف.", "MAX(" + metric + ") OVER () computes the table-wide maximum without collapsing rows."],
      ["اطرح " + metric + " من نتيجة MAX(" + metric + ") OVER () ورتّب بـ ORDER BY Id.", "Subtract " + metric + " from MAX(" + metric + ") OVER () and finish with ORDER BY Id."]],
    ["تضاعف القيمة في تقرير مستقل", "Double values through a CTE", "WITH Doubled AS (SELECT Id, Label, " + metric + " * 2 AS Total FROM " + table + ") SELECT Label, Total FROM Doubled ORDER BY Id;", rows => rows.map(row => [row[1], row[3] * 2]),
      ["عرّف جدول مؤقت بـ WITH Doubled AS (...) بيختار Id وLabel و" + metric + " * 2 AS Total.", "Define WITH Doubled AS (...) selecting Id, Label, and " + metric + " * 2 AS Total."],
      ["في الاستعلام النهائي اختار Label وTotal من Doubled ورتّب حسب Id.", "In the outer query select Label and Total from Doubled ordered by Id."]],
    ["أول اتنين بعد أعلى نتيجة", "Next two items after the highest value", base + " ORDER BY " + metric + " DESC, Id LIMIT 2 OFFSET 1;", rows => ordered(rows).slice(1, 3).map(pair),
      ["رتّب تنازليًا بـ " + metric + " DESC, Id، وخد صفّين بـ LIMIT 2 بعد تخطّي الأول بـ OFFSET 1.", "Sort by " + metric + " DESC, Id, then use LIMIT 2 OFFSET 1."],
      ["OFFSET 1 بتسيب المركز الأول، فـ LIMIT 2 بتجيب المركزين 2 و3.", "OFFSET 1 skips rank 1 so LIMIT 2 returns ranks 2 and 3."]],
    ["فرق قيمة العنصر عن اللي بعده", "Compare each value to its successor", "SELECT Label, " + metric + " - LEAD(" + metric + ", 1, 0) OVER (ORDER BY Id) FROM " + table + " ORDER BY Id;", rows => rows.map((row, i) => [row[1], row[3] - (rows[i + 1]?.[3] || 0)]),
      ["دالة LEAD بتقرأ قيمة الصف التالي؛ مرّر لها (" + metric + ", 1, 0) مع OVER (ORDER BY Id).", "LEAD reads the next row's value; pass (" + metric + ", 1, 0) with OVER (ORDER BY Id)."],
      ["اطرح نتيجة LEAD من " + metric + " ورتّب الناتج النهائي بـ ORDER BY Id.", "Subtract the LEAD expression from " + metric + " and end with ORDER BY Id."]]
  ];
  return specs[index];
}

const analyticsTasks = [
  ["اعرض Label والقيمة لأكبر صفّين. رتّب القيمة تنازليًا ثم Id تصاعديًا.", "Return Label and value for the two highest rows. Sort value descending, then Id ascending."],
  ["اعرض Label والقيمة للصفوف اللي أعلى من المتوسط، مرتبة حسب Id.", "Return Label and value for rows above the average, ordered by Id."],
  ["اعرض Label ورقم ترتيبه باستخدام ROW_NUMBER على القيمة تنازليًا وId تصاعديًا، واعرض الصفوف بترتيب Id.", "Return Label and ROW_NUMBER by value descending and Id ascending, then show rows in Id order."],
  ["اعرض Label والمجموع التراكمي للقيمة بترتيب Id.", "Return Label and the running value sum in Id order."],
  ["اعرض Label وقيمة الصف السابق من LAG حسب Id. ابدأ بصفر واعرض بترتيب Id.", "Return Label and the previous value using LAG by Id, defaulting to zero. Output in Id order."],
  ["اعرض Label والقيمة للصفوف اللي GroupId فيها NULL، بترتيب Id.", "Return Label and value where GroupId is NULL, ordered by Id."],
  ["اعرض Label وأقل قيمة من مجموعته بـ MIN OVER وتقسيم حسب GroupId. اعرض حسب Id.", "Return Label and the group's minimum value with MIN OVER partitioned by GroupId. Order by Id."],
  ["اعرض Label والفرق بين أكبر قيمة في الجدول وقيمته، مرتّب حسب Id.", "Return Label and the maximum table value minus its own value, in Id order."],
  ["استخدم CTE اسمها Doubled تضع القيمة المضاعفة في Total، واعرض Label وTotal بترتيب Id.", "Use a Doubled CTE with twice the value as Total. Return Label and Total in Id order."],
  ["اعرض Label والقيمة في المركزين 2 و3 بترتيب القيمة تنازليًا ثم Id تصاعديًا.", "Return Label and value for positions 2 and 3 by value descending, then Id ascending."],
  ["اعرض Label والقيمة الحالية ناقص التالية بـ LEAD. لو مفيش صف بعده اطرح صفر. رتّب حسب Id.", "Return Label and the current value minus the next value using LEAD. Default the next value to zero. Order by Id."]
];

function analysisReport(context) {
  const [ar, en, sql, evaluate, sqlHint, sqlDetail] = analyticQuery(context);
  const { table, metric, rows } = context;
  const targetId = context.index === 4 ? 3 : 4;
  const changed = rows.map(([id, label, group, value]) => [id, label, group, id === targetId ? value + 40 : value]);
  const task = analyticsTasks[context.index];
  return reportLab(context, {
    id: "analysis", topic: "combined-reports", level: "advanced",
    title: [ar, en],
    sql,
    sqlTask: [
      "من جدول " + table + ": " + task[0] + " عمود القيمة هنا " + metric + ".",
      "From table " + table + ": " + task[1] + " The value column is " + metric + "."
    ],
    sqlHint,
    sqlDetail,
    samples: [
      { rows: evaluate(rows) },
      { rows: evaluate(changed), setup: "UPDATE " + table + " SET " + metric + " = " + metric + " + 40 WHERE Id = " + targetId + ";" }
    ],
    format: ([label, value]) => label + " = " + value,
    example: 'Console.WriteLine(fields[0] + " = " + fields[1]);',
    csharpTask: [
      "المصفوفة fields جاهزة لكل صف: fields[0] الاسم وfields[1] الرقم. اطبع السطر بالصيغة: الاسم، مسافة، =، مسافة، ثم الرقم.",
      "fields is ready per row: fields[0] is the label and fields[1] is the number. Print each line as label, space, =, space, then the number."
    ],
    csHint: [
      "ادمج fields[0] ثم \" = \" ثم fields[1] داخل Console.WriteLine.",
      "Join fields[0], \" = \", and fields[1] inside Console.WriteLine."
    ],
    csDetail: [
      "حافظ على وجود مسافة واحدة قبل وبعد علامة = علشان يطابق التقرير المطلوب.",
      "Keep one space before and after = to match the exact report format."
    ]
  });
}

export const expandedCombinedLabs = contexts.map(createFixture).flatMap(context => [
  lookup(context), filterByMetric(context), directory(context), groupTotals(context), writeRecord(context), analysisReport(context)
]);
