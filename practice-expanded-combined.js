import { sameText } from "./practice-exercise.js";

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

function planStep(action, direction) {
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
    hint: options[toSql ? 0 : 1]
  };
}

const readLabel = 'string raw = Console.ReadLine() ?? "";';
const formatRows = "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] fields = line.Split('|');\n    {{edit}}\n}";
const joinText = (context, action) => [context.name[0] + " · " + action[0], context.name[1] + " · " + action[1]];

function combinedLab(context, { id, topic, level, title, query, csharp }) {
  const bridge = { query: "query", ...csharp.bridge };
  const toSql = bridge.direction === "write";
  const boundary = toSql ? sameText(bridge.parameter) : ["صفوف الاستعلام", "Query rows"];
  return {
    id: "bridge-" + context.id + "-" + id, topic, level, title: joinText(context, title),
    goal: query.task,
    sketch: toSql ? [sameText("C#"), boundary, sameText("SQLite")] : [sameText("SQLite"), boundary, sameText("C#")],
    fixture: context.fixture,
    steps: [
      { ...planStep(query.task, bridge.direction), table: context.table },
      {
        id: "query", kind: "sql", table: context.table,
        title: ["اكتب خطوة SQLite", "Write the SQLite step"],
        hint: ["استعمل أسماء الأعمدة من الجدول الظاهر.", "Use the column names shown in the table."],
        ...query
      },
      {
        id: "format", kind: "csharp",
        title: toSql ? ["جهّز الوسيط في C#", "Prepare the parameter with C#"] : ["حوّل الصفوف في C#", "Transform the rows in C#"],
        hint: toSql
          ? ["اطبع قيمة واحدة عشان المعمل يربطها بالاستعلام.", "Print one value so the lab can bind it to the statement."]
          : ["كل سطر واصل من SQLite بيمثّل صف واحد.", "Every line from SQLite represents one row."],
        ...csharp,
        bridge
      }
    ]
  };
}

function parameterLab(context, { id, topic, level, title, parameter, sql, sqlTask, verify, buildRows, prepare, output }) {
  const cases = prepare.samples.map(([input, value]) => ({
    input,
    output: String(value),
    rows: buildRows(value),
    params: { [parameter]: value }
  }));
  return combinedLab(context, {
    id, topic, level, title,
    query: { task: sqlTask, example: sql, cases, verify },
    csharp: {
      task: output,
      template: prepare.template || readLabel + "\n{{edit}}",
      example: prepare.example,
      cases,
      bridge: { direction: "write", parameter }
    }
  });
}

function lookup(context) {
  const { table, metric, rows, labels, index } = context;
  const fold = index % 3 === 0;
  const transform = fold ? ".Trim().ToLowerInvariant()" : ".Trim()";
  return parameterLab(context, {
    id: "lookup", topic: "combined-input", level: "beginner",
    title: fold ? ["بحث يتجاهل فراغات الأطراف وحالة الحروف", "Trim and normalize a lookup"] : ["مرّر اسمًا منظّفًا للبحث", "Pass a trimmed lookup value"],
    parameter: "@label",
    sql: "SELECT Label, " + metric + " FROM " + table + " WHERE " + (fold ? "LOWER(Label)" : "Label") + " = @label;",
    sqlTask: [
      "اعرض Label و" + metric + " للصف اللي " + (fold ? "LOWER(Label)" : "Label") + " فيه يساوي @label.",
      "Return Label and " + metric + " with " + (fold ? "LOWER(Label)" : "Label") + " equal to @label."
    ],
    buildRows: value => rows.filter(([, label]) => (fold ? label.toLowerCase() : label) === value).map(([, label, , count]) => [label, count]),
    prepare: {
      example: "Console.WriteLine(raw" + transform + ");",
      samples: labels.slice(0, 2).map(label => [" " + (fold ? label.toUpperCase() : label) + "  ", fold ? label.toLowerCase() : label])
    },
    output: fold
      ? ["اطبع raw بعد Trim وتحويل الحروف لـ lowercase ثابتة باستخدام ToLowerInvariant.", "Print raw after Trim and ToLowerInvariant."]
      : ["اطبع raw بعد Trim. الفراغات جوّه الاسم تفضل موجودة.", "Print raw after Trim. Keep whitespace inside the label."]
  });
}

const thresholds = [
  { expression: "value", input: n => String(n), task: ["حوّل raw لعدد صحيح واطبعه.", "Parse raw as an integer and print it."] },
  { expression: "Math.Abs(value)", input: n => String(-n), task: ["اقرأ العدد، اطبع القيمة المطلقة بـ Math.Abs.", "Read the integer and print its absolute value with Math.Abs."] },
  { expression: "value / 2", input: n => String(n * 2), task: ["المدخل ضعف الحد المطلوب. اقسمه قسمة صحيحة على 2 واطبع الناتج.", "The input is twice the desired threshold. Divide it by 2 and print the integer result."] },
  { expression: "value + 1", input: n => String(n - 1), task: ["زوّد قيمة المدخل 1 واطبعها.", "Add 1 to the input integer and print it."] }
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
      "اعرض Label و" + metric + " لما " + metric + " " + sign + " قيمة @limit كعدد صحيح.",
      "Return Label and " + metric + " when " + metric + " " + sign + " the integer value of @limit."
    ],
    buildRows: limit => rows.filter(row => below ? row[3] <= limit : row[3] >= limit).map(([, label, , value]) => [label, value]),
    prepare: {
      template: readLabel + "\nint value = int.Parse(raw);\n{{edit}}",
      example: "Console.WriteLine(" + normalize.expression + ");",
      samples: values.slice(0, 2).map(value => [normalize.input(value), value])
    },
    output: normalize.task
  });
}

function reportLab(context, { id, topic, level, title, sql, sqlTask, samples, format, example, csharpTask }) {
  const cases = samples.map(sample => ({ ...sample, output: sample.rows.map(format).join("\n") }));
  return combinedLab(context, {
    id, topic, level, title,
    query: { task: sqlTask, example: sql, ordered: true, cases },
    csharp: { task: csharpTask, template: formatRows, example, cases, bridge: { direction: "read" } }
  });
}

function directory(context) {
  const { table, groups, rows, groupRows, index } = context;
  const keep = index % 2 === 0;
  const start = keep ? 0 : 1;
  return reportLab(context, {
    id: "directory", topic: "combined-relations", level: "intermediate",
    title: keep ? ["دليل يحتفظ بعناصر بدون مجموعة", "Build a directory that keeps unassigned items"] : ["اعرض العناصر المرتبطة بكل مجموعة", "Build a directory of assigned items"],
    sql: "SELECT e.Label, g.Name FROM " + table + " e " + (keep ? "LEFT " : "") + "JOIN " + groups + " g ON e.GroupId = g.Id WHERE e.Id > @after ORDER BY e.Id;",
    sqlTask: [
      "اعرض Label وName بالربط " + (keep ? "LEFT JOIN" : "INNER JOIN") + ". خلي e.Id > @after ورتّب حسب e.Id.",
      "Return Label and Name with " + (keep ? "LEFT JOIN" : "INNER JOIN") + ". Keep e.Id > @after and sort by e.Id."
    ],
    samples: [start, 2].map(after => ({
      params: { "@after": after },
      rows: rows.filter(([id, , group]) => id > after && (keep || group !== null))
        .map(([, label, group]) => [label, group === null ? null : groupRows[group - 1][1]])
    })),
    format: ([label, group]) => label + " → " + (group || "Unassigned"),
    example: 'Console.WriteLine(fields[0] + " → " + (fields[1] == "" ? "Unassigned" : fields[1]));',
    csharpTask: ['اطبع كل صف بصيغة "Label → Group". استخدم Unassigned لو المجموعة فاضية.', 'Print each row as "Label → Group". Use Unassigned when the group is empty.']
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
      "اعرض اسم المجموعة و" + aggregate.sql + "(" + metric + ") لعناصرها اللي Id عندها ≥ @start. رتّب حسب g.Id.",
      "Return the group name and " + aggregate.sql + "(" + metric + ") for its rows with Id >= @start. Sort by g.Id."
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
      "اطبع اسم المجموعة وبعده : ثم Target لو الناتج " + threshold + " أو أكتر وإلا Pending.",
      "Print the group name, a colon and space, then Target for a value at least " + threshold + ", or Pending."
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
      sqlTask: ["أضف @label إلى Label في المجموعة 1 وبقيمة " + metric + " تساوي صفر.", "Insert @label as Label in group 1 with " + metric + " set to zero."],
      buildRows: label => [...existing, [5, label, 0]],
      prepare: { example: "Console.WriteLine(raw.Trim());", samples: [["  New item ", "New item"], [" O'Neil ", "O'Neil"]] },
      output: ["شيل الفراغات من طرفي raw واطبع الاسم.", "Trim the ends of raw and print the name."]
    });
  }
  if (index % 3 === 1) {
    return parameterLab(context, {
      id: "update", topic: "combined-writes", level: "advanced", title: ["حدّث قيمة مع منع السالب", "Update a value without allowing negatives"],
      parameter: "@value", verify,
      sql: "UPDATE " + table + " SET " + metric + " = CAST(@value AS INTEGER) WHERE Id = 2;",
      sqlTask: ["عدّل " + metric + " للصف 2 إلى @value كعدد صحيح.", "Set " + metric + " of item 2 to @value as an integer."],
      buildRows: value => existing.map(([id, label, count]) => [id, label, id === 2 ? value : count]),
      prepare: { example: "Console.WriteLine(Math.Max(0, int.Parse(raw)));", samples: [["-7", 0], [" 31 ", 31]] },
      output: ["حوّل raw لعدد. اطبع الأكبر من العدد وصفر باستخدام Math.Max.", "Parse raw and print the greater of the number and zero using Math.Max."]
    });
  }
  return parameterLab(context, {
    id: "remove", topic: "combined-writes", level: "advanced", title: ["احذف سجلًا محدّدًا بمعرّف مكتوب", "Delete one item using a typed ID"],
    parameter: "@id", verify,
    sql: "DELETE FROM " + table + " WHERE Id = CAST(@id AS INTEGER);",
    sqlTask: ["احذف السجل اللي Id عنده يساوي @id كعدد صحيح.", "Delete the row whose Id equals the integer @id."],
    buildRows: id => existing.filter(row => row[0] !== id),
    prepare: { example: "Console.WriteLine(int.Parse(raw));", samples: [[" 002 ", 2], ["004", 4]] },
    output: ["اقرأ raw كعدد صحيح واطبعه بدون الأصفار في البداية.", "Parse raw as an integer and print it without leading zeros."]
  });
}

function analyticQuery(context) {
  const { table, metric, index } = context;
  const base = "SELECT Label, " + metric + " FROM " + table;
  const total = rows => rows.reduce((sum, row) => sum + row[3], 0);
  const pair = ([, label, , value]) => [label, value];
  const ordered = rows => rows.slice().sort((a, b) => b[3] - a[3] || a[0] - b[0]);
  const specs = [
    ["أعلى قيمتين", "Two largest values", base + " ORDER BY " + metric + " DESC, Id LIMIT 2;", rows => ordered(rows).slice(0, 2).map(pair)],
    ["قيم أعلى من المتوسط", "Above-average values", base + " WHERE " + metric + " > (SELECT AVG(" + metric + ") FROM " + table + ") ORDER BY Id;", rows => rows.filter(row => row[3] > total(rows) / rows.length).map(pair)],
    ["ترتيب كل عنصر حسب قيمته", "Rank each item by value", "SELECT Label, ROW_NUMBER() OVER (ORDER BY " + metric + " DESC, Id) FROM " + table + " ORDER BY Id;", rows => rows.map(row => [row[1], ordered(rows).findIndex(other => other[0] === row[0]) + 1])],
    ["مجموع تراكمي", "Running totals", "SELECT Label, SUM(" + metric + ") OVER (ORDER BY Id ROWS UNBOUNDED PRECEDING) FROM " + table + " ORDER BY Id;", rows => rows.map((row, i) => [row[1], total(rows.slice(0, i + 1))])],
    ["القيمة السابقة لكل عنصر", "Previous values for each item", "SELECT Label, LAG(" + metric + ", 1, 0) OVER (ORDER BY Id) FROM " + table + " ORDER BY Id;", rows => rows.map((row, i) => [row[1], i ? rows[i - 1][3] : 0])],
    ["العناصر اللي لسه من غير مجموعة", "Items without a group", base + " WHERE GroupId IS NULL ORDER BY Id;", rows => rows.filter(row => row[2] === null).map(pair)],
    ["أقل قيمة في كل مجموعة", "Minimum value per group", "SELECT Label, MIN(" + metric + ") OVER (PARTITION BY GroupId) FROM " + table + " ORDER BY Id;", rows => rows.map(row => [row[1], Math.min(...rows.filter(other => other[2] === row[2]).map(other => other[3]))])],
    ["فرق كل قيمة عن أعلى قيمة", "Difference from the maximum", "SELECT Label, MAX(" + metric + ") OVER () - " + metric + " FROM " + table + " ORDER BY Id;", rows => rows.map(row => [row[1], Math.max(...rows.map(other => other[3])) - row[3]])],
    ["تضاعف القيمة في تقرير مستقل", "Double values through a CTE", "WITH Doubled AS (SELECT Id, Label, " + metric + " * 2 AS Total FROM " + table + ") SELECT Label, Total FROM Doubled ORDER BY Id;", rows => rows.map(row => [row[1], row[3] * 2])],
    ["أول اتنين بعد أعلى نتيجة", "Next two items after the highest value", base + " ORDER BY " + metric + " DESC, Id LIMIT 2 OFFSET 1;", rows => ordered(rows).slice(1, 3).map(pair)],
    ["فرق قيمة العنصر عن اللي بعده", "Compare each value to its successor", "SELECT Label, " + metric + " - LEAD(" + metric + ", 1, 0) OVER (ORDER BY Id) FROM " + table + " ORDER BY Id;", rows => rows.map((row, i) => [row[1], row[3] - (rows[i + 1]?.[3] || 0)])]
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
  const [ar, en, sql, evaluate] = analyticQuery(context);
  const { table, metric, rows } = context;
  const targetId = context.index === 4 ? 3 : 4;
  const changed = rows.map(([id, label, group, value]) => [id, label, group, id === targetId ? value + 40 : value]);
  const task = analyticsTasks[context.index];
  return reportLab(context, {
    id: "analysis", topic: "combined-reports", level: "advanced",
    title: [ar, en],
    sql,
    sqlTask: [task[0] + " عمود القيمة هنا " + metric + ".", task[1] + " The value column is " + metric + "."],
    samples: [
      { rows: evaluate(rows) },
      { rows: evaluate(changed), setup: "UPDATE " + table + " SET " + metric + " = " + metric + " + 40 WHERE Id = " + targetId + ";" }
    ],
    format: ([label, value]) => label + " = " + value,
    example: 'Console.WriteLine(fields[0] + " = " + fields[1]);',
    csharpTask: ["اطبع كل سطر في التقرير كاسم، مسافة، =، مسافة، ثم الرقم.", "Print each report line as a label, a space, =, a space, then the number."]
  });
}

export const expandedCombinedLabs = contexts.map(createFixture).flatMap(context => [
  lookup(context), filterByMetric(context), directory(context), groupTotals(context), writeRecord(context), analysisReport(context)
]);
