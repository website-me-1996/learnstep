// @ts-nocheck — Phase 2 engine migration; strict internal typing scheduled with Phase 3 practice migration.
import { databaseLessonBinding } from "./database-lesson-catalog.ts";
import { databaseRecaps } from "./database-lesson-copy.ts";
import { checkPracticeStep, practiceInputLimit } from "../../../practice/practice-check.ts";
import { buildInteractiveChapterScenes } from "./dbms-interactive-parser.ts";

const pair = value => [String(value), String(value)];
const names = values => values.map(value => showCell(value)).join(" · ");
const showCell = value => value === null ? "NULL" : String(value);
const selectKinds = new Set(["SELECT", "WITH"]);

function snapshot(data, options = {}) {
  return { name: data.name, columns: data.columns, rows: data.rows, ...options };
}

function onlyRow(data, index, columns = []) {
  return snapshot(data, { rows: [data.rows[index]], rowNumbers: [index + 1], marks: columns.map(column => [0, column]) });
}

function output(data, index = 0) {
  return snapshot(data, { rows: data.rows[index] ? [data.rows[index]] : [] });
}

function ask(id, clause, prompt, tables, options, correct, detail = {}) {
  return {
    id, kind: "choice", clause, prompt, tables, options: options.map(option => Array.isArray(option) ? option : pair(option)), correct, ...detail
  };
}

function fill(id, clause, prompt, tables, field, expected, detail = {}) {
  return { id, kind: "cell", clause, prompt, tables, field, expected, ...detail };
}

export function sqlClauses(sql) {
  const clauses = {};
  const tokens = [...sql.matchAll(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:\"\"|[^"])*"|[A-Za-z_][A-Za-z_0-9]*|[()]/g)];
  let depth = 0;
  let tail;
  for (const [index, token] of tokens.entries()) {
    if (token[0] === "(") depth++;
    else if (token[0] === ")") depth--;
    if (depth !== 0) continue;
    let key = token[0].toUpperCase();
    let end = token.index + token[0].length;
    if (["GROUP", "ORDER"].includes(key) && tokens[index + 1]?.[0].toUpperCase() === "BY") {
      key += " BY";
      end = tokens[index + 1].index + 2;
    }
    if (["UNION", "INTERSECT", "EXCEPT"].includes(key) && tail) break;
    if (!["SELECT", "FROM", "WHERE", "GROUP BY", "HAVING", "ORDER BY", "LIMIT", "OFFSET"].includes(key)) continue;
    if (tail) tail.body = sql.slice(tail.end, token.index).trim();
    tail = { start: token.index, end, body: "" };
    clauses[key] = tail;
  }
  if (tail && !tail.body) tail.body = sql.slice(tail.end).trim().replace(/;\s*$/, "");
  return clauses;
}

const clauseCode = (clauses, name) => clauses[name] ? name + " " + clauses[name].body : "";
const combined = (...segments) => segments.filter(Boolean).join(" ");
const isPrepared = value => value && typeof value.sql === "string" && value.sql.length <= practiceInputLimit;

function setupRequest(binding, query, additions = {}) {
  return { fixture: binding.fixture, params: binding.params, setup: binding.setup, query, ...additions };
}

function sourceTable(binding) {
  return binding.fixture.tables.find(item => item.name.toLowerCase() === binding.tableName?.toLowerCase())
    || binding.fixture.tables[0];
}

function primarySnapshots(binding) {
  const source = sourceTable(binding);
  return source ? [snapshot(source)] : [];
}

function queryStage(tables, key) {
  return { name: key, columns: tables.columns, rows: tables.rows };
}

function authoredFoundation(lesson, binding, lessonNumber = lesson.order + 1) {
  const [name, row, column, prompt, options, second] = binding.foundation;
  const tables = binding.fixture.tables;
  const source = tables.find(item => item.name === name);
  const related = tables.find(item => item.name === second);
  return [
    ask("foundation", column, prompt, [onlyRow(source, row, [column]), ...(related ? [snapshot(related)] : [])], options, 0, {
      note: lessonNumber === 14 || lessonNumber === 45 ? source.definition : undefined,
      after: onlyRow(source, row, [column]),
      hint: second ? [
        "ابدأ من " + column + " في " + name + " وطابقه مع Id في " + second + ".",
        "Start at " + column + " in " + name + " and match it to Id in " + second + "."
      ] : [
        "بص على الخانة المظلّلة في " + name + " واقرأ اسم العمود والقيمة اللي تحته.",
        "Read the highlighted column heading and the value underneath it in " + name + "."
      ]
    })
  ];
}

function authoredDecision(decision, order) {
  const { context, columns, rows, question, options, hint, effect, code } = decision;
  const table = { name: ["بيانات المثال", "Example data"], columns, rows };
  // Vary button order without changing it on every visit.
  const correct = order % options.length;
  const buttons = options.slice();
  if (correct) [buttons[0], buttons[correct]] = [buttons[correct], buttons[0]];
  return [ask("decision", ["قرار في المثال", "Case study"], question, [table], buttons, correct, {
    context, line: code, hint, effect
  })];
}

function sourceStep(binding, clauses) {
  const table = sourceTable(binding);
  if (!table?.rows.length || !clauses.FROM) return null;
  const other = binding.fixture.tables.find(candidate => candidate !== table)?.name || "SELECT";
  return ask("source", "FROM", ["من أي جدول يبدأ المثال ده؟", "Which table supplies the starting rows?"],
    [onlyRow(table, 0)], [table.name, other], 0, {
      line: "FROM " + clauses.FROM.body.split(/\b(?:LEFT|RIGHT|FULL|INNER|CROSS|JOIN)\b/i)[0].trim(),
      after: onlyRow(table, 0),
      hint: ["ابدأ بالجدول المكتوب فوق صف المصدر.", "Start with the table named above the source row."],
      detail: ["FROM يحدد منين جاية الصفوف قبل اختيار خانات العرض.", "FROM supplies the rows before output columns are chosen."]
    });
}

function compareStage(id, key, state, rowIndex, accepted, line) {
  const columns = state.columns.filter(column => column !== "__include");
  const sceneTable = { ...state, columns, rows: state.rows.map(row => row.slice(0, columns.length)) };
  return ask(id, key,
    [key === "HAVING" ? "هل المجموعة دي تحقق شرط HAVING؟" : "هل الصف ده يحقق الشرط ويفضل في النتيجة؟",
      key === "HAVING" ? "Does this group satisfy HAVING?" : "Does this row satisfy the condition and remain?"],
    [onlyRow(sceneTable, rowIndex)],
    [["يفضل في النتيجة", "Keep it"], ["يتشال من النتيجة", "Exclude it"]], accepted ? 0 : 1, {
      line, focus: ["اقرأ الشرط في السطر، وقارنه بالقيم في الصف. اختار الزر المناسب.",
        "Read the condition in the SQL and compare it with the row. Choose the matching button."],
      after: accepted ? onlyRow(sceneTable, rowIndex) : { ...sceneTable, rows: [] },
      effect: accepted ? ["القيم حققت الشرط. الصف المعروض يفضل في الناتج.", "The values met the condition, so this row remains."]
        : ["الصف لم يحقق الشرط، فمش هيظهر في الناتج.", "The row failed the condition, so it is excluded."],
      hint: ["اختبر الشرط على القيم الظاهرة في الصف ده.", "Test the condition against the displayed row."],
      detail: ["اقرأ القيمة اللي الشرط بيختبرها، واحسم هل الشرط صحيح للصف الحالي.", "Read the tested value and decide whether the condition is true for this row."]
    });
}

function joinSpec(binding, from) {
  const match = /^(\w+)(?:\s+(?:AS\s+)?(\w+))?\s+(?:(LEFT(?:\s+OUTER)?|FULL(?:\s+OUTER)?|RIGHT(?:\s+OUTER)?|INNER|CROSS)\s+)?JOIN\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?(?:\s+ON\s+(\w+)\.(\w+)\s*=\s*(\w+)\.(\w+))?/i.exec(from);
  if (!match) return null;
  const [, leftName, leftAlias, mode = "INNER", rightName, rightAlias, a, aKey, b, bKey] = match;
  const left = binding.fixture.tables.find(table => table.name.toLowerCase() === leftName.toLowerCase());
  const right = binding.fixture.tables.find(table => table.name.toLowerCase() === rightName.toLowerCase());
  if (!left?.rows.length || !right?.rows.length) return null;
  if (mode.toUpperCase() === "CROSS") return { left, right, cross: true, clause: "CROSS JOIN " + rightName };
  const firstAlias = (leftAlias || leftName).toLowerCase();
  const forward = a?.toLowerCase() === firstAlias;
  if (!a || !b || ![a.toLowerCase(), b.toLowerCase()].includes(firstAlias)) return null;
  const leftKey = forward ? aKey : bKey;
  const rightKey = forward ? bKey : aKey;
  const leftIndex = left.columns.findIndex(column => column.toLowerCase() === leftKey.toLowerCase());
  const rightIndex = right.columns.findIndex(column => column.toLowerCase() === rightKey.toLowerCase());
  if (leftIndex < 0 || rightIndex < 0) return null;
  const equal = (l, r) => l[leftIndex] !== null && l[leftIndex] === r[rightIndex];
  return {
    left, right, leftKey, rightKey, leftIndex, rightIndex, equal,
    outer: /^(LEFT|FULL)/i.test(mode),
    clause: "ON " + a + "." + aKey + " = " + b + "." + bKey,
    joinClause: mode + " JOIN " + rightName + (rightAlias ? " " + rightAlias : "")
  };
}

function joinDecision(spec, leftRow, rightRow, id, showLineAfter = false) {
  const { left, right, leftIndex, rightIndex, equal, clause } = spec;
  const l = left.rows[leftRow], r = right.rows[rightRow];
  const accepted = equal(l, r);
  const labels = ["ضم الصفين", "Join these rows"];
  const result = {
    name: "JOIN",
    columns: [left.name + "." + left.columns[leftIndex], right.name + "." + right.columns[rightIndex]],
    rows: accepted ? [[l[leftIndex], r[rightIndex]]] : []
  };
  return ask(id, "ON", ["هل نضم الصفين دول في الناتج؟", "Should these two rows be joined?"],
    [onlyRow(left, leftRow, [left.columns[leftIndex]]), onlyRow(right, rightRow, [right.columns[rightIndex]])],
    [labels, ["تخطّى الزوج", "Skip this pair"]], accepted ? 0 : 1, {
      line: clause, showLineAfter, after: result,
      focus: ["قارن الرقم المظلّل في الجدول الأول بالرقم المظلّل في الجدول التاني، واختار هل يتضموا.",
        "Compare the highlighted values in both tables. Choose whether to join these rows."],
      effect: accepted ? ["الرقمين متساويين، فـ ON ضم الصفين.", "The two values match, so ON joins the rows."]
        : ["الرقمين مختلفين، فـ ON تخطّى الزوج ده.", "The two values differ, so ON skips this pair."],
      hint: ["بص على الرقم المميز في كل جدول.", "Look at the highlighted ID in each table."],
      detail: ["قارن " + left.columns[leftIndex] + " مع " + right.columns[rightIndex] + " في الصفّين دول.", "Compare " + left.columns[leftIndex] + " with " + right.columns[rightIndex] + " in these two rows."],
      retry: [
        left.name + "." + left.columns[leftIndex] + " قيمته " + showCell(l[leftIndex]) + "، و" + right.name + "." + right.columns[rightIndex] + " قيمته " + showCell(r[rightIndex]) + ". قارن القيمتين.",
        left.name + "." + left.columns[leftIndex] + " is " + showCell(l[leftIndex]) + "; " + right.name + "." + right.columns[rightIndex] + " is " + showCell(r[rightIndex]) + ". Compare those values."
      ]
    });
}

function joinSteps(binding, clauses) {
  const spec = joinSpec(binding, clauses.FROM.body);
  if (!spec) return [];
  const { left, right, leftIndex, rightIndex, equal, outer, clause, joinClause } = spec;
  if (spec.cross) {
    return [fill("pairs", "CROSS JOIN", ["كام زوج يتكوّن لصف الغرفة الأول؟", "How many pairs does the first room produce?"],
      [onlyRow(left, 0), snapshot(right)], pair("pairs"), right.rows.length, {
        line: clause, hint: ["امشِ على كل الفترات مع نفس الغرفة.", "Pair the same room with each shift."],
        after: { name: "CROSS JOIN", columns: [...left.columns, ...right.columns], rows: right.rows.map(row => [...left.rows[0], ...row]) }
      })];
  }
  if (outer) {
    const unmatched = left.rows.findIndex(row => !right.rows.some(other => equal(row, other)));
    if (unmatched >= 0) {
      return [ask("preserve-left", "JOIN", ["مفيش صف مطابق للسجل المميز. إيه اللي يحصل لصف المصدر؟", "The highlighted source row has no match. What happens to it?"],
        [onlyRow(left, unmatched, [left.columns[leftIndex]]), snapshot(right)], [["يبقى مع NULL في الجانب التاني", "Keep it with NULL on the other side"], ["يتشال من الناتج", "Remove it from the result"]], 0, {
          line: joinClause + "\n" + clause,
          after: { name: "JOIN", columns: [left.columns[leftIndex], right.columns[rightIndex]], rows: [[left.rows[unmatched][leftIndex], null]] },
          hint: ["راجع نوع الربط واسم الجدول على شماله في الاستعلام.", "Check the join type and which table is on its left."]
        })];
    }
  }

  const leftRow = binding.operation === "join-pilot" ? left.rows.findIndex(row => row.includes("Bag")) : 0;
  const match = right.rows.findIndex(row => equal(left.rows[leftRow], row));
  const different = right.rows.findIndex(row => !equal(left.rows[leftRow], row));
  const steps = [];
  if (different >= 0) steps.push(joinDecision(spec, leftRow, different, "on-skip", true));
  if (match >= 0) steps.push(joinDecision(spec, leftRow, match, "on-keep"));
  if (binding.operation !== "join-pilot" || match < 0) return steps;
  const record = left.rows[leftRow], category = right.rows[match];
  const columns = ["product_name", "category_id", "id", "name"];
  const partial = { name: "JOIN", columns, rows: [[record[1], record[2], null, null]], empty: [[0, 2], [0, 3]] };
  steps.push(
    fill("joined-id", "JOIN", ["املأ id الخاص بالفئة في صف الربط.", "Fill the category id in the joined row."],
      [onlyRow(right, match, ["id"]), { ...partial, marks: [[0, "id"]] }], pair("id"), category[0], {
        line: clause,
        after: { ...partial, rows: [[record[1], record[2], category[0], null]], empty: [[0, 3]] },
        hint: ["اقرأ id من صف الفئة المطابق.", "Read id from the matched category row."]
      }),
    fill("joined-name", "JOIN", ["املأ name من صف الفئة اللي اتضمّ.", "Fill name from the matched category row."],
      [onlyRow(right, match, ["name"]), { ...partial, rows: [[record[1], record[2], category[0], null]], empty: [[0, 3]], marks: [[0, "name"]] }],
      pair("name"), category[1], {
        line: clause,
        after: { name: "JOIN", columns, rows: [[record[1], record[2], category[0], category[1]]] },
        hint: ["name بتتاخد من نفس صف الفئة اللي طابق رقمه.", "Read name from the same matched category row."]
      }),
    ask("join-projection", "SELECT", ["خد الخانتين اللي SELECT هتعرضهم من الصف اللي اتكوّن.", "Choose the two cells SELECT will display."],
      [{ name: "JOIN", columns, rows: [[record[1], record[2], category[0], category[1]]], marks: [[0, "product_name"], [0, "name"]] }],
      ["product_name · name", "category_id · id"], 0, {
        line: clauseCode(clauses, "SELECT"),
        after: { name: "SELECT", columns: ["product_name", "name"], rows: [[record[1], category[1]]] }
      }),
    ask("read-join", "JOIN", ["اقرأ JOIN. إيه الصفوف المرشحة للضم مع Bag قبل تطبيق ON في صورة التتبّع؟", "Read JOIN. Which rows are candidates for Bag before applying ON in this trace?"],
      [onlyRow(left, leftRow), snapshot(right)],
      [["كل صفوف الفئات", "All category rows"], ["الفئة الأولى فقط", "Only the first category"]], 0, {
        line: joinClause, full: true, acceptText: true,
        aliases: [["كل صفوف الاقسام", "كل صفوف الأقسام", "كل الفئات", "كل الصفوف", "الاتنين", "all rows", "both rows"], ["اول صف", "أول صف", "الاول", "first"]],
        hint: ["في الصورة الذهنية دي لسه شرط ON ما اتطبّقش.", "In this mental trace, ON has not filtered the candidates."],
        detail: ["الخطوة الجاية هتقارن رقم فئة Bag بكل صف ممكن.", "The next step compares Bag’s category ID with the candidate row."],
        note: ["دي صورة تعليمية للأزواج المرشحة. المحرك ممكن ينفّذ الربط بطريقة مختلفة.", "This is a teaching trace of candidate pairs. The database can execute the join differently."]
      }),
    joinDecision(spec, leftRow, match, "read-on")
  );
  return steps;
}

async function readScenes(binding, execute, result) {
  const clauses = sqlClauses(binding.sql);
  const operation = binding.operation;
  const run = async (query, name) => queryStage(await execute(setupRequest(binding, query)), name);
  const from = clauseCode(clauses, "FROM");
  const where = clauseCode(clauses, "WHERE");
  const grouping = clauseCode(clauses, "GROUP BY");
  const select = clauseCode(clauses, "SELECT");
  const order = clauseCode(clauses, "ORDER BY");
  const steps = [];
  if (!["join-pilot", "cte", "recursive", "outer", "cross"].includes(operation)) {
    const stage = sourceStep(binding, clauses);
    if (stage) steps.push(stage);
  }
  if (clauses.FROM && ["join-pilot", "join", "outer", "cross"].includes(operation)) {
    steps.push(...joinSteps(binding, clauses));
  }
  if (from && where && ["filter", "group", "having", "aggregate", "subquery", "distinct", "join"].includes(operation)) {
    const matched = await run("SELECT *, CASE WHEN (" + clauses.WHERE.body + ") THEN 1 ELSE 0 END AS __include " + from, "WHERE");
    const index = matched.rows.findIndex(row => row.at(-1) === 1);
    if (matched.rows.length) steps.push(compareStage("where", "WHERE", matched, Math.max(0, index), index >= 0, where));
  }
  if (from && grouping && ["group", "having", "aggregate"].includes(operation)) {
    const groups = await run(combined("SELECT " + clauses["GROUP BY"].body + ", COUNT(*) AS row_count", from, where, grouping), "GROUP BY");
    const index = groups.rows.findIndex(row => row[0] !== null);
    if (index >= 0) {
      const members = await run(combined("SELECT *", from, where), "FROM");
      const groupColumn = clauses["GROUP BY"].body.split(".").at(-1);
      const groupIndex = members.columns.indexOf(groupColumn);
      const memberIndex = members.rows.findIndex(row => row[groupIndex] === groups.rows[index][0]);
      if (memberIndex >= 0) {
        steps.push(fill("membership", "GROUP BY", [
          "اكتب مفتاح المجموعة اللي الصف المميز هينضم لها.",
          "Enter the grouping key for the highlighted row."
        ], [onlyRow(members, memberIndex, [groupColumn])], pair(groupColumn), groups.rows[index][0], {
          line: grouping,
          after: { name: "GROUP BY", columns: [groupColumn], rows: [[groups.rows[index][0]]] },
          hint: ["اقرأ قيمة المفتاح في الصف. الصفوف بنفس القيمة بتدخل نفس المجموعة.", "Read the key in the row. Equal keys go in the same group."]
        }));
      }
      steps.push(fill("group", "GROUP BY", ["كام صف اتجمع في المجموعة ذات المفتاح " + showCell(groups.rows[index][0]) + "؟",
        "How many rows are in the group with key " + showCell(groups.rows[index][0]) + "?"],
      [members], pair("COUNT(*)"), groups.rows[index].at(-1), {
        line: grouping,
        after: output(groups, index),
        hint: ["عدّ الصفوف اللي ليها نفس قيمة مفتاح المجموعة.", "Count the rows with that grouping key."],
        detail: ["ركّز على عمود " + clauses["GROUP BY"].body + " وعدّ الصفوف المطابقة.", "Read " + clauses["GROUP BY"].body + " and count matching rows."]
      }));
    }
  }
  if (from && !grouping && operation === "aggregate") {
    const rows = await run(combined("SELECT *", from, where), "FROM");
    const aggregates = [...clauses.SELECT.body.matchAll(/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(([^()]+)\)/gi)];
    for (const [index, aggregate] of aggregates.entries()) {
      const [expression, functionName, column] = aggregate;
      const value = await run(combined("SELECT " + expression, from, where), functionName);
      steps.push(fill("aggregate-" + index, functionName, [
        "احسب " + expression + " على الصفوف الظاهرة.",
        "Calculate " + expression + " for the displayed rows."
      ], [snapshot(rows, { marks: rows.rows.map((_, row) => [row, column]) })], pair(expression), value.rows[0][0], {
        line: "SELECT " + expression, after: value,
        hint: ["ركّز على العمود اللي بتقرأه الدالة في الصفوف دي.", "Read just the column used by this aggregate."]
      }));
    }
  }
  const inner = operation === "subquery" && where.match(/\(\s*(SELECT AVG\([^()]+\)\s+FROM\s+\w+)\s*\)/i);
  if (inner) {
    const intermediate = await run(inner[1], "SELECT");
    const source = primarySnapshots(binding);
    steps.splice(steps[0]?.id === "source" ? 1 : 0, 0, fill("subquery-value", "SELECT", [
      "احسب القيمة اللي الاستعلام الداخلي هيرجّعها للشرط.",
      "Calculate the value that the inner query supplies to the condition."
    ], source, pair(intermediate.columns[0]), intermediate.rows[0][0], {
      line: inner[1], after: intermediate,
      hint: ["اقرأ العمود داخل AVG. احسب متوسط قيمه هنا الأول.", "Read the column in AVG and find its average before applying the outer condition."]
    }));
  }
  if (from && clauses.HAVING && grouping && operation === "having") {
    const having = clauseCode(clauses, "HAVING");
    const matched = await run(combined(select + ", CASE WHEN (" + clauses.HAVING.body + ") THEN 1 ELSE 0 END AS __include", from, where, grouping), "HAVING");
    if (matched.rows.length) {
      const index = Math.max(0, matched.rows.findIndex(row => row.at(-1) === 0));
      steps.push(compareStage("having", "HAVING", matched, index, matched.rows[index].at(-1) === 1, having));
    }
  }

  if (["order", "page"].includes(operation) && from && order) {
    const prior = await run(combined(select, from, where), "SELECT");
    const sorted = await run(combined(select, from, where, order), "ORDER BY");
    if (sorted.rows.length) {
      const expected = sorted.rows[0][0];
      steps.push(fill("first", "ORDER BY",
        ["اكتب قيمة " + sorted.columns[0] + " للصف اللي هيظهر أولًا بعد الترتيب.", "Enter " + sorted.columns[0] + " for the first row after sorting."],
        [prior], pair(sorted.columns[0]), expected, { line: order, after: output(sorted), hint: ["بص على عمود الترتيب واتجاهه في السطر.", "Check the sort key and direction in the clause."] }));
      if (operation === "page" && clauses.OFFSET) {
        const skipped = Number(clauses.OFFSET?.body || 0);
        steps.push(fill("offset", "OFFSET", ["كام صف هنتخطّى من القائمة المرتبة؟", "How many rows are skipped in the sorted list?"],
          [sorted], pair("OFFSET"), skipped, {
            line: combined(clauseCode(clauses, "LIMIT"), clauseCode(clauses, "OFFSET")),
            after: output(result), hint: ["عدّ الصفوف من بداية القائمة المرتبة.", "Count from the start of the sorted list."]
          }));
      } else if (operation === "page" && clauses.WHERE) {
        steps.push(ask("keyset-boundary", "WHERE", [
          "آخر طلب في الصفحة السابقة رقمه 2. هل الطلب 2 يظهر تاني في الصفحة الجديدة؟",
          "The previous page ended on order 2. Does order 2 appear again on the new page?"
        ], [primarySnapshots(binding)[0]], [["يتخطّى الطلب 2", "Skip order 2"], ["يظهر الطلب 2", "Include order 2"]], 0, {
          line: where, after: output(result),
          hint: ["قارن علامة > بالحد 2. هل القيمة اللي بتساوي الحد تعدّي؟",
            "Look at > and the boundary 2. Does a value equal to the boundary pass?"],
          effect: ["الصفحة بتبدأ بعد 2، والطلب 2 يفضل في الصفحة السابقة.",
            "The new page starts after 2, keeping order 2 on the previous page."]
        }));
      }
    }
  }

  if (operation === "distinct" && from) {
    const prior = await run(combined("SELECT " + clauses.SELECT.body.replace(/^DISTINCT\s+/i, ""), from, where), "قبل DISTINCT");
    const repeated = prior.rows.find((row, index) => prior.rows.some((other, i) => i < index && JSON.stringify(other) === JSON.stringify(row)));
    if (repeated && prior.columns.length === 1) steps.push(fill("duplicates", "DISTINCT", ["حدّد قيمة بتتكرر في صفوف العرض قبل DISTINCT.", "Find a repeated value before DISTINCT."],
      [prior], pair(prior.columns[0]), repeated[0], {
        alternatives: prior.rows.filter((row, index) => prior.rows.some((other, i) => i < index && other[0] === row[0])).map(row => row[0]),
        line: select, after: { ...prior, rows: [repeated] }, hint: ["دوّر على نفس القيمة في صفين مختلفين.", "Look for a value appearing in two rows."]
      }));
  }

  if (operation === "cte" && /^WITH\s+\w+\s+AS\s+\(/i.test(binding.sql) && clauses.SELECT) {
    const prefix = binding.sql.slice(0, clauses.SELECT.start);
    const alias = /^WITH\s+(\w+)/i.exec(prefix)[1];
    const middle = await run(prefix + " SELECT * FROM " + alias + ";", alias);
    steps.push(fill("cte", "WITH", ["كام صف وصل للجدول الوسيط " + alias + "؟", "How many rows reach the intermediate table " + alias + "?"],
      [middle], pair(alias), middle.rows.length, { line: prefix.trim(), after: output(middle), hint: ["عدّ صفوف الجدول الوسيط قبل SELECT الأخير.", "Count the intermediate rows before the outer SELECT."] }));
  }

  if (operation === "window" && result.rows.length) {
    const original = sourceTable(binding);
    const column = result.columns.at(-1);
    const index = result.rows.findIndex(row => row.at(-1) !== null);
    // Use a partition with two placements for the original ROW_NUMBER example.
    const target = operation === "window" && binding.original ? result.rows.findIndex(row => row.at(-1) === 2) : index;
    if (target >= 0) {
      const record = result.rows[target];
      const same = binding.original ? original.rows.filter(row => row[1] === record[0])
        : original.rows.slice(Math.max(0, target - 1), target + 1);
      steps.push(fill("window-cell", "OVER", [
        "املأ " + column + " للصف " + names(record.slice(0, -1)) + ".",
        "Fill " + column + " for row " + names(record.slice(0, -1)) + "."
      ], [snapshot(original, { rows: same })], pair(column), record.at(-1), {
        line: select, after: output(result, target),
        hint: ["اقرأ الترتيب داخل OVER وابدأ بالصف السابق أو أول صف في المجموعة.", "Read the window order and find the previous row or the first row of the partition."]
      }));
    }
  }

  if (operation === "case") {
    const rows = await run("SELECT Id, Status, CASE WHEN Status = 'paid' THEN 1 ELSE 0 END AS counted FROM Orders", "CASE");
    const record = rows.rows.findIndex(row => row[1] === "pending");
    steps.push(fill("case", "CASE", ["الطلب المميز حالته pending. كام يضيف لعدد الطلبات المدفوعة؟", "The selected order is pending. How much does it add to the paid count?"],
      [onlyRow({ ...rows, columns: ["Id", "Status"], rows: rows.rows.map(row => row.slice(0, 2)) }, record, ["Status"])], pair("CASE"), rows.rows[record][2], {
        line: "CASE WHEN Status = 'paid' THEN 1 ELSE 0 END",
        after: output(rows, record), hint: ["اختبر قيمة Status الحالية على شرط WHEN.", "Test the row's Status against WHEN."]
      }));
  }

  if (operation === "projection" && result.columns.length) {
    const original = primarySnapshots(binding)[0];
    const chosen = result.columns[0];
    steps.push(ask("project", "SELECT", ["إيه اسم أول خانة في ناتج العرض؟", "What is the first output column called?"],
      original ? [onlyRow(original, 0, [chosen])] : [], [chosen, result.columns[1] || (chosen === "Id" ? "Label" : "Id")], 0, {
      line: select,
        after: output(result), hint: ["اقرأ أول عمود أو اسمه المستعار بعد SELECT.", "Read the first expression or alias after SELECT."]
      }));
  }
  return steps;
}

async function linkedQueryScenes(binding, execute) {
  const [source] = primarySnapshots(binding);
  if (binding.rightJoinExample) {
    const statement = binding.sql.replace("FULL OUTER JOIN", "RIGHT JOIN");
    const query = await execute(setupRequest(binding, statement, { fixture: binding.rightJoinExample }));
    const departments = binding.rightJoinExample.tables.find(table => table.name === "Departments");
    return [ask("preserve-right", "RIGHT JOIN",
      ["قسم Testing موجود في الجدول اليمين ومفيش طالب تابع له. هل القسم يظهر في ناتج RIGHT JOIN؟",
        "Testing is in the right-hand table and has no students. Does it appear in the RIGHT JOIN result?"],
      [source, onlyRow(departments, departments.rows.length - 1, ["DepartmentName"])],
      [["يظهر القسم واسم الطالب NULL", "Keep the department with a NULL student name"], ["القسم يختفي", "Exclude the department"]],
      query.rows.some(row => row[0] === null && row[1] === "Testing") ? 0 : 1, {
        line: statement, after: output(queryStage(query, "الناتج"), query.rows.findIndex(row => row[1] === "Testing")),
        hint: ["حدد الجدول المكتوب بعد RIGHT JOIN. بعد كده شوف Testing موجود في أنهي جدول.",
          "Find the table after RIGHT JOIN. Then check which table contains Testing."],
        effect: ["Testing فضل في النتيجة لأنه في Departments، الجدول اليمين. خانة الطالب ظهرت NULL.",
          "Testing stays in the result because it is in Departments, the right-hand table. The student name is NULL."]
      })];
  }
  if (binding.operation === "recursive") {
    const index = source.rows.findIndex(row => row[1] === null);
    const root = source.rows[index];
    const childIndex = source.rows.findIndex(row => row[1] === root[0]);
    return [
      fill("root", "WITH RECURSIVE", ["اكتب اسم القسم اللي parent_id بتاعه NULL.", "Enter the name of the department whose parent_id is NULL."],
        [source], pair("name"), root[2], {
          line: "SELECT id, parent_id, name FROM departments WHERE parent_id IS NULL",
          hint: ["ابدأ بعمود parent_id ودور فيه على NULL.", "Start at parent_id and find NULL."],
          after: onlyRow(source, index, ["name"])
        }),
      fill("child", "JOIN", ["اكتب parent_id في صف Teaching اللي يربطه بالجذر.", "Enter the parent_id in Teaching's row that links it to the root."],
        [snapshot(source, { marks: [[index, "id"], [childIndex, "parent_id"]] })], pair("parent_id"), root[0], {
          line: "JOIN tree t ON d.parent_id = t.id",
          hint: ["قارن id في صف School بقيمة parent_id في صف Teaching.", "Compare id in School with parent_id in Teaching."],
          after: onlyRow(source, childIndex, ["parent_id"])
        })
    ];
  }
  if (binding.operation === "not-in") {
    const students = binding.fixture.tables.find(table => table.name === "Students");
    const withNull = binding.sql.replace(" WHERE DepartmentId IS NOT NULL", "");
    const blocked = queryStage(await execute(setupRequest(binding, withNull)), "الناتج");
    return [ask("not-in-null", "NOT IN",
      ["قبل استبعاد NULL، هل هيظهر قسم من غير طلاب في نتيجة NOT IN؟", "Before excluding NULL, will NOT IN return any departments without students?"],
      [snapshot(students, { marks: students.rows.flatMap((row, i) => row[2] === null ? [[i, "DepartmentId"]] : []) }), source],
      [["ولا قسم هيظهر", "No departments appear"], ["هيظهر كل قسم من غير طلاب", "All departments without students appear"]],
      blocked.rows.length === 0 ? 0 : 1, {
        line: withNull, after: blocked,
        hint: ["عمود DepartmentId في الطلاب فيه NULL. قارن معنى رقم مفقود برقم قسم معروف.", "Students.DepartmentId contains NULL. Think about comparing an unknown value with a department ID."],
        effect: ["وجود NULL خلّى المقارنة غير محسومة للأقسام اللي ملهاش تطابق. الخطوة الجاية تستبعد NULL.",
          "NULL makes the comparison unknown for departments without a match. The next step excludes NULL."]
      })];
  }
  return [];
}

function writeScenes(binding, before, after) {
  const op = binding.operation;
  const start = primarySnapshots(binding);
  const action = op === "schema" ? ["عرّف جزءًا من المخطط", "Define part of the schema"]
    : op === "transaction" ? ["ابدأ معاملة على جدول stock", "Start a transaction on stock"]
      : ["غيّر الصفوف في جدول التدريب", "Change rows in the training table"];
  return [
    ask("action", op === "schema" ? "DDL" : op === "transaction" ? "BEGIN" : binding.sql.trim().split(/\s+/)[0].toUpperCase(),
      ["إيه الأثر المطلوب في اللقطة دي؟", "What effect are you going to observe?"],
      start, [action, ["اعرض أسماء الأعمدة فقط", "Only list existing column names"]], 0, {
        line: op === "transaction" ? before : binding.sql,
        showLineAfter: true,
        after: op === "transaction" ? start[0] : output(after),
      context: binding.task,
        hint: ["حدّد هل الأمر يغيّر البيانات أو تعريف الجدول، وبص على اسم هدفه.", "Identify whether the statement changes rows or schema, and find its target."]
      })
  ];
}

export async function prepareDatabaseLesson(lesson, execute) {
  const binding = databaseLessonBinding(lesson);
  if (!binding) return null;
  if (binding.operation === "interactive-chapter") {
    return {
      lesson,
      binding,
      recap: lesson.summary || lesson.whyUse,
      revision: 1,
      scenes: buildInteractiveChapterScenes(lesson, binding.steps)
    };
  }
  const lessonNumber = binding.lessonNumber ?? (lesson.order + 1);
  const recap = binding.decision?.effect || databaseRecaps[lessonNumber];
  const plan = { lesson, binding, recap, revision: 1 };
  if (binding.decision) return { ...plan, scenes: authoredDecision(binding.decision, lessonNumber - 1) };
  if (binding.operation === "foundation") return { ...plan, scenes: authoredFoundation(lesson, binding, lessonNumber) };
  if (!isPrepared(binding)) return null;
  const before = binding.sql.trim();
  const transaction = binding.operation === "transaction";
  const authoredStatements = transaction ? before.split(";").map(text => text.trim()).filter(Boolean) : [];
  const query = transaction ? authoredStatements[1] + ";" : before;
  const request = setupRequest(binding, query, { verify: binding.verify });
  const result = queryStage(await execute(transaction
    ? setupRequest(binding, binding.verify, { previous: authoredStatements })
    : request), "الناتج");
  const reading = selectKinds.has(query.split(/\s+/)[0].toUpperCase()) && !binding.verify;
  const scenes = reading ? [
    ...await linkedQueryScenes(binding, execute), ...await readScenes(binding, execute, result)
  ] : writeScenes(binding, authoredStatements[0], result);
  const clauses = reading ? sqlClauses(before) : {};
  const ordered = Boolean(binding.ordered || clauses["ORDER BY"]);
  if (reading) {
    scenes.push({
      id: "predict", kind: "predict", clause: "SELECT", full: true,
      line: clauseCode(clauses, "SELECT"), tables: predictionSources(binding),
      prompt: ["توقّع الصفوف اللي الاستعلام هيعرضها.", "Predict the rows this query will display."],
      focus: result.rows.length
        ? ["ابدأ بصف واحد. اكتب قيمه بنفس ترتيب أعمدة جدول الناتج، وبين كل قيمتين حط |. تقدر تضيف باقي الصفوف كل صف في سطر.",
          "Start with one row. Use the output column order and separate values with |. Enter any additional rows on separate lines."]
        : ["اكتب القيم حسب أعمدة الناتج. لو الاستعلام مش هيرجّع صفوف، اكتب «لا توجد صفوف».",
          "Use the output column order. If the query returns nothing, enter “no rows.”"],
      hint: ["ابدأ برؤوس أعمدة الناتج. اختار صفًا واحدًا وتتبّع القيم منه.", "Start with the output headers and trace one row."],
      detail: ["اقرأ السطر المميز واملأ الخانات حسب ترتيب رؤوس الجدول.", "Read the active clause and fill cells in the displayed column order."],
      expected: result, ordered, after: result
    });
  }
  const cases = [{ params: binding.params, setup: binding.setup, rows: result.rows, columns: result.columns }];
  for (const test of binding.alternateCases || []) {
    const alternative = await execute({ ...request, params: test.params, setup: test.setup });
    cases.push({ params: test.params, setup: test.setup, rows: alternative.rows, columns: alternative.columns });
  }
  const starter = reading && clauses.FROM ? before.slice(0, clauses.SELECT.start) + "SELECT ____\n" + combined(
    clauseCode(clauses, "FROM"), clauseCode(clauses, "WHERE"), clauseCode(clauses, "GROUP BY"),
    clauseCode(clauses, "HAVING"), clauseCode(clauses, "ORDER BY"), clauseCode(clauses, "LIMIT"), clauseCode(clauses, "OFFSET")
  ) + ";" : query.replace(/\b(WHERE|VALUES|AS)\b[\s\S]*$/i, "$1 ____;");
  scenes.push({
    id: "write", kind: "sql", clause: reading ? "SQL" : transaction ? "UPDATE" : query.split(/\s+/)[0].toUpperCase(),
    tables: reading ? predictionSources(binding) : primarySnapshots(binding),
    prompt: binding.task || (reading
      ? ["اكتب الاستعلام اللي يرجّع الأعمدة المطلوبة لنفس النتيجة.", "Write a query that returns the required columns and rows."]
      : ["اكتب الأمر اللي يعمل نفس التغيير في جدول التدريب.", "Write the statement that makes the same change in the training data."]),
    field: pair("SQL"),
    hint: ["ابدأ من اسم الجدول اللي قدّامك واكتب الجزء الأول من الأمر.", "Start with the visible table name and the first clause."],
    detail: ["لو عرفت شكل الأمر وناقصك اسم، افتح الهيكل وكمّل الفراغ من الجدول.", "If you know the statement shape, open the scaffold and fill the missing name from the table."],
    starter: starter === query ? "" : starter,
    solution: query, expected: result, after: result,
    check: { id: "write", kind: "sql", cases, verify: binding.verify, ordered }
  });
  return { ...plan, scenes };
}

function predictionSources(binding) {
  const sources = primarySnapshots(binding);
  const referenced = binding.fixture.tables.filter(table =>
    table.name !== sources[0]?.name && new RegExp("\\b(?:FROM|JOIN)\\s+" + table.name + "\\b", "i").test(binding.sql));
  return [...sources, ...referenced.map(table => snapshot(table))];
}

export function evaluateDatabaseSql(plan, scene, code, execute, signal) {
  const command = code.trim().match(/^(?:--[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*([a-z]+)/i)?.[1]?.toUpperCase();
  const expected = scene.solution.match(/^[a-z]+/i)?.[0].toUpperCase();
  const isRead = selectKinds.has(expected);
  if (isRead ? !selectKinds.has(command) : command !== expected) {
    return { error: ["ابدأ بنوع الأمر المناسب للسؤال.", "Start with the statement type asked for in this step."] };
  }
  return checkPracticeStep({ fixture: plan.binding.fixture }, scene.check, code, {}, { sql: execute }, signal);
}
