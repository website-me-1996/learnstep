// @ts-nocheck — Phase 2 engine migration; strict internal typing scheduled with Phase 3 practice migration.
import { school, sqlLabs } from "../../../practice/content/practice-sql-content.ts";
import { expandedSqlLabs } from "../../../practice/content/practice-expanded-sql.ts";
import { databaseLessonCases } from "./database-lesson-cases.ts";

const labs = new Map([...sqlLabs, ...expandedSqlLabs].map(lab => [lab.id, lab]));
const shop = labs.get("sql-join-product-name").fixture;
const shopProducts = shop.tables.find(table => table.name === "Products");
const shopOrders = shop.tables.find(table => table.name === "Orders");
const categories = [...new Set(shopProducts.rows.map(row => row[2]))];
const table = (name, columns, definition, rows) => ({ name, columns, definition, rows });
const products = table("products", ["id", "product_name", "category_id", "unit_price"],
  "id INTEGER PRIMARY KEY, product_name TEXT NOT NULL, category_id INTEGER, unit_price INTEGER",
  shopProducts.rows.map(([id, name, category, price]) => [id, name, categories.indexOf(category) + 1, price]));
const productFixture = { tables: [
  table("categories", ["id", "name"], "id INTEGER PRIMARY KEY, name TEXT NOT NULL", categories.map((name, index) => [index + 1, name])),
  products
] };
const namesFixture = rows => ({ tables: [table("products", ["id", "product_name"], "id INTEGER PRIMARY KEY, product_name TEXT NOT NULL", rows)] });
const stockFixture = { tables: [table("stock", ["product_id", "quantity"], "product_id INTEGER PRIMARY KEY, quantity INTEGER NOT NULL", [[1, 12], [2, 30]])] };
const salesFixture = { tables: [table("sales", ["id", "product_id", "sold_at"], "id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL, sold_at TEXT NOT NULL",
  shopOrders.rows.map(([id, , productId, , date]) => [id, productId, date]))] };
const departmentTree = { tables: [table("departments", ["id", "parent_id", "name"],
  "id INTEGER PRIMARY KEY, parent_id INTEGER, name TEXT NOT NULL", [
    [1, null, "School"], [2, 1, "Teaching"], [3, 2, "Languages"], [4, 1, "Administration"]
  ])] };
const schoolWithEmptyDepartment = {
  tables: school.tables.map(item => item.name === "Departments"
    ? { ...item, rows: [...item.rows, [4, "Testing"]] } : item)
};
const fixtureSource = ["بيانات من تطبيقات SQL، بأسماء الأعمدة المستخدمة في الدرس.", "Data from SQL Practice, with the lesson's column names."];
const posSource = ["كميات المخزون 12 و30 من بيانات مشروع الكاشير.", "Stock quantities 12 and 30 from the POS project seed."];

const nativeExamples = {
  8: ["projection", productFixture, "products", undefined, "sql-titles-prices"],
  50: ["projection", productFixture, "products", undefined, "sql-titles-prices"],
  53: ["filter", { tables: [
    { ...products, rows: products.rows.map(([id, name, category, price]) => [id, name, category, id === 3 ? 100 : price]) }
  ] }, "products", undefined, "student-filter"],
  62: ["aggregate", productFixture, "products", undefined, "department-count"],
  65: ["group", productFixture, "products", undefined, "department-count"],
  69: ["join-pilot", productFixture, "products", undefined, "student-departments"],
  77: ["schema", { tables: [] }, "products", "SELECT name, type, pk FROM pragma_table_info('products') ORDER BY cid;", "sql-category-table"],
  79: ["schema", { tables: [] }, "products", 'SELECT name, pk, "notnull" FROM pragma_table_info(\'products\') ORDER BY cid;', "sql-required-name"],
  84: ["write", namesFixture([]), "products", "SELECT id, product_name FROM products ORDER BY id;", "library-loans"],
  85: ["write", namesFixture([[1, "Notebook"], [2, "Pen"]]), "products", "SELECT id, product_name FROM products ORDER BY id;", "stock-update"],
  93: ["window", salesFixture, "sales", undefined, "sql-customer-row-number"],
  100: ["transaction", stockFixture, "stock", "SELECT product_id, quantity FROM stock ORDER BY product_id;", "stock-update"],
  101: ["transaction", stockFixture, "stock", "SELECT product_id, quantity FROM stock ORDER BY product_id;", "stock-update"]
};

const practiceExamples = {
  51: ["sql-alias-book-title", "projection"],
  52: ["sql-distinct-departments", "distinct"],
  54: ["sql-available-and-cheap", "filter"],
  55: ["sql-inclusive-range", "filter"],
  56: ["sql-title-prefix", "filter"],
  57: ["sql-null-department", "filter"],
  58: ["sql-sort-two-fields", "order"],
  59: ["sql-price-page-two", "page"],
  60: ["sql-two-counts", "case"],
  63: ["sql-sum-paid", "aggregate"],
  64: ["sql-price-range", "aggregate"],
  66: ["department-count", "having", "having"],
  68: ["sql-count-status", "group"],
  70: ["unassigned-students", "outer", "left"],
  72: ["sql-three-way-join", "join"],
  73: ["sql-self-join", "join"],
  74: ["sql-cross-join", "cross"],
  75: ["sql-join-product-name", "join"],
  76: ["sql-not-exists-paid", "subquery"],
  80: ["sql-unique-coupon", "schema"],
  81: ["sql-default-shipment", "schema"],
  82: ["sql-review-reference", "schema"],
  86: ["sql-remove-cancelled", "write"],
  87: ["sql-above-average", "subquery"],
  89: ["sql-exists-paid", "subquery"],
  90: ["sql-category-leaders", "subquery"],
  91: ["sql-paid-orders-cte", "cte"],
  94: ["sql-previous-order", "window"],
  106: ["sql-price-index", "schema"]
};

const relatedExamples = {
  61: {
    operation: "projection", labId: "unassigned-students", fixture: school, tableName: "Students",
    sql: "SELECT s.Name, COALESCE(d.DepartmentName, 'Unassigned') AS DepartmentName, CAST(s.Score AS TEXT) AS Score FROM Students s LEFT JOIN Departments d ON s.DepartmentId = d.Id;"
  },
  67: {
    operation: "group", labId: "sql-sort-two-fields", fixture: shop, tableName: "Orders",
    sql: "SELECT Placed, COUNT(*) AS Total FROM Orders GROUP BY Placed ORDER BY Placed;"
  },
  71: {
    operation: "outer", labId: "unassigned-students", fixture: school, tableName: "Students",
    sql: "SELECT s.Name, d.DepartmentName FROM Students s FULL OUTER JOIN Departments d ON s.DepartmentId = d.Id;",
    alternateCases: [{ setup: "INSERT INTO Departments (Id, DepartmentName) VALUES (4, 'Testing');" }],
    rightJoinExample: schoolWithEmptyDepartment
  },
  88: {
    operation: "not-in", fixture: schoolWithEmptyDepartment, tableName: "Departments",
    sql: "SELECT DepartmentName FROM Departments WHERE Id NOT IN (SELECT DepartmentId FROM Students WHERE DepartmentId IS NOT NULL);",
    alternateCases: [{ setup: "UPDATE Students SET DepartmentId = 4 WHERE Id = 4;" }],
    task: ["اعرض DepartmentName للأقسام من غير طلاب. تجاهل DepartmentId اللي قيمته NULL داخل الاستعلام الفرعي.",
      "Return DepartmentName for departments with no students. Exclude NULL DepartmentId values inside the subquery."]
  },
  92: {
    operation: "recursive", fixture: departmentTree, tableName: "departments",
    sql: "WITH RECURSIVE tree AS (\n  SELECT id, parent_id, name FROM departments WHERE parent_id IS NULL\n  UNION ALL\n  SELECT d.id, d.parent_id, d.name FROM departments d JOIN tree t ON d.parent_id = t.id\n)\nSELECT name FROM tree ORDER BY id;",
    alternateCases: [{ setup: "INSERT INTO departments VALUES (5, 3, 'Arabic');" }],
    task: ["اكتب WITH RECURSIVE يبدأ بالقسم اللي parent_id بتاعه NULL، ويتبع الأبناء، ويعرض name بترتيب id.",
      "Write a WITH RECURSIVE query starting at the NULL parent_id, following children, and listing name by id."]
  },
  108: {
    operation: "page", fixture: shop, tableName: "Orders",
    sql: "SELECT Id, Placed FROM Orders WHERE Id > 2 ORDER BY Id LIMIT 2;",
    task: ["اعرض Id وPlaced لأول طلبين بعد Id = 2. رتّب حسب Id تصاعديًا.",
      "Return Id and Placed for the first two orders after Id = 2, sorted by increasing Id."]
  }
};

const nativeTasks = {
  8: ["اعرض product_name وunit_price من products.", "Return product_name and unit_price from products."],
  50: ["اعرض اسم المنتج وسعره بترتيب الأعمدة product_name ثم unit_price.", "Return product name and price, with product_name followed by unit_price."],
  53: ["اعرض id وproduct_name للمنتجات ذات unit_price يساوي 100 أو أعلى.", "Return id and product_name where unit_price is 100 or above."],
  62: ["اعرض category_id وعدد منتجات الفئة في عمود item_count.", "Return category_id and the number of products in each category as item_count."],
  65: ["اجمع المنتجات حسب category_id، واعرض رقم الفئة وعدد منتجاتها باسم item_count.", "Group products by category_id and return the category ID and its product count as item_count."],
  69: ["اعرض product_name من products وname من categories. اربط category_id بمعرّف الفئة id.", "Return product_name from products and name from categories. Match category_id to the category id."],
  77: ["أنشئ products بعمود id من نوع BIGINT مفتاح أساسي، وproduct_name من نوع TEXT إجباري.", "Create products with a BIGINT primary key id and required TEXT product_name."],
  79: ["أنشئ products بمفتاح أساسي id نوعه BIGINT، وامنع NULL في product_name من نوع TEXT.", "Create products with a BIGINT primary key id and prevent NULL in its TEXT product_name."],
  84: ["أضف منتجًا إلى products بحيث يكون id = 1 وproduct_name = Notebook.", "Insert a product into products with id = 1 and product_name = Notebook."],
  85: ["غيّر اسم المنتج id = 1 إلى Notebook Pro. اعرض id وproduct_name بعد التعديل باستخدام RETURNING.", "Rename product id = 1 to Notebook Pro. Use RETURNING to display id and product_name after the update."],
  93: ["اعرض product_id وsold_at ورقّم مبيعات كل منتج حسب sold_at في عمود اسمه position.", "Return product_id and sold_at, numbering each product’s sales by sold_at as position."],
  100: ["اكتب أمر UPDATE يخصم قطعة واحدة من المنتج 1 في stock، بشرط تكون quantity أكبر من صفر.", "Write an UPDATE that subtracts one unit from product 1 in stock only when quantity is positive."],
  101: ["اكتب تعديلًا يخصم قطعة من المنتج 1 لو متوفرة، ويسيّب باقي المنتجات في stock.", "Decrement available stock for product 1 by one, leaving the other products unchanged."]
};

const foundationQuestions = {
  5: ["Students", 0, "Score", ["أي عمود فيه درجة مريم؟", "Which column contains Mariam’s score?"], ["Score", "Id"]],
  6: ["Students", 1, "Name", ["اقرأ قيمة Name في الصف رقم 2.", "Read Name in the row with ID 2."], ["Ali", "Mariam"]],
  7: ["Students", 0, "Score", ["أي قيمة هنا ينفع تجمعها لحساب الدرجات؟", "Which column contains values you can sum as scores?"], ["Score", "Name"]],
  10: ["Students", 3, "DepartmentId", ["إيه قيمة DepartmentId المسجّلة لسلمى؟", "What is Salma’s recorded DepartmentId?"], ["NULL", "0"]],
  12: ["Students", 0, "Id", ["أي خانة بتحدّد سجل الطالب بصورة فريدة؟", "Which field uniquely identifies a student record?"], ["Id", "Score"]],
  14: ["Students", 1, "Score", ["ايه النوع المسجّل لعمود Score في تعريف الجدول؟", "Which type is declared for Score in the table definition?"], ["INTEGER", "TEXT"]],
  29: ["Students", 1, "DepartmentId", ["اتبع رقم القسم في صف Ali. أي صف من Departments يصل له الرقم؟", "Follow Ali’s department ID to its row in Departments."], ["Data", "Web"], "Departments"],
  32: ["Students", 0, "DepartmentId", ["مريم رقم قسمها 1. اختار طالبًا تاني له نفس رقم القسم.", "Mariam has department ID 1. Choose another student with that ID."], ["Nour", "Ali"]],
  34: ["Students", 3, "DepartmentId", ["هل يقدر سجل Salma يفضل موجودًا قبل اختيار القسم؟", "Can Salma’s record exist before her department is assigned?"], [["يبقى السجل", "Keep the record"], ["يشترط وجود قسم", "A department is required"]]],
  43: ["Students", 1, "DepartmentId", ["أي عمود في صف Ali يشير لمعرّف في جدول Departments؟", "Which column in Ali’s row points to an ID in Departments?"], ["DepartmentId", "Id"], "Departments"],
  45: ["Students", 0, "Name", ["أي خانة يفرض عليها تعريف الجدول قيمة باستخدام NOT NULL من بين الاختيارين؟", "Which of these two columns is declared NOT NULL?"], ["Name", "DepartmentId"]],
  46: ["Departments", 0, "Id", ["أين تسجّل قسمًا جديدًا قبل تسجيل أي طلاب فيه؟", "Where can you register a new department before it has students?"], ["Departments", "Students"]],
  47: ["Students", 1, "DepartmentId", ["في قاموس البيانات، اكتب وظيفة DepartmentId في هذا الجدول.", "In the data dictionary, what is the role of DepartmentId?"], [["يشير إلى Departments.Id", "References Departments.Id"], ["يخزن درجة الطالب", "Stores the student’s score"]]]
};

export function databaseLessonBinding(lesson: { id: string; order: number; code?: string; steps?: readonly unknown[] } | null | undefined): Record<string, unknown> | null {
  if (!lesson) return null;
  if (Array.isArray(lesson.steps) && lesson.steps.some(s => {
    const step = s as Record<string, unknown> | null;
    return !!step && Array.isArray(step["quiz"]) && step["quiz"].length > 0 && typeof step["contentMarkdown"] === "string";
  })) {
    return {
      operation: "interactive-chapter",
      fixture: { tables: [] },
      steps: lesson.steps,
      source: [
        "فصل تفاعلي في أساسيات ومعمارية وتصميم قواعد البيانات.",
        "Interactive chapter on DBMS fundamentals, architecture, and ERD."
      ]
    };
  }
  if (!/^database-\d{3}-/.test(lesson.id)) return null;
  const number = Number(lesson.id.slice(9, 12));
  const foundation = foundationQuestions[number];
  if (foundation) return {
    operation: "foundation", lessonNumber: number, fixture: school, foundation, labId: "student-departments",
    labTitle: labs.get("student-departments")?.title,
    source: ["لقطة من بيانات الطلاب والأقسام في التطبيق العملي.", "A scene from the students-and-departments exercise in Practice."]
  };
  const related = relatedExamples[number];
  if (related) return {
    ...related,
    lessonNumber: number,
    ...(related.labId ? { labTitle: labs.get(related.labId)?.title } : {}),
    task: related.task || {
      61: ["اعرض Name وDepartmentName وScore. استخدم Unassigned لو اسم القسم مفقود، وحوّل Score إلى نص.",
        "Return Name, DepartmentName and Score. Use Unassigned for a missing department name and convert Score to text."],
      67: ["اعرض تاريخ Placed وعدد الطلبات Total لكل يوم بترتيب التاريخ.", "Return Placed and the daily order count Total, sorted by date."],
      71: ["اعرض Name وDepartmentName لكل الصفوف المطابقة، وخلي سجلات الطرفين غير المطابقة تظهر باستخدام FULL OUTER JOIN.",
        "Return Name and DepartmentName for matches, keeping unmatched records on both sides with FULL OUTER JOIN."]
    }[number],
    source: related.labId
      ? ["لقطة مكمّلة على بيانات تمرين مرتبط بالدرس.", "A supplementary scene using data from a related exercise."]
      : ["بيانات تدريبية صغيرة لمثال الدرس.", "Small training dataset for this lesson."]
  };
  const native = nativeExamples[number];
  if (native) {
    const [operation, fixture, tableName, verify, labId] = native;
    const source = number === 53
      ? ["أسعار من التطبيق العملي. سعر Bag هنا 100 عشان نجرّب حد المقارنة في الدرس.", "Practice prices. Bag is set to 100 here to test the lesson's comparison boundary."]
      : operation === "transaction" ? posSource
        : number === 84 || number === 85 ? ["حالة تدريبية لجدول products مبنية على INSERT في الدرس 84.", "A training state for products based on the INSERT in lesson 84."]
          : operation === "schema" ? ["مخطط جدول التدريب من تعريف الدرس.", "A training table schema from the lesson."]
            : fixtureSource;
    return { operation, lessonNumber: number, fixture, tableName, sql: lesson.code, verify, task: nativeTasks[number], source, original: true,
      ...(labId && labs.has(labId) ? { labId, labTitle: labs.get(labId)?.title } : {}),
      ordered: operation === "transaction" || operation === "write" || operation === "schema" };
  }
  const decision = databaseLessonCases[number];
  if (decision) return {
    operation: "decision", lessonNumber: number, fixture: { tables: [] }, decision,
    source: ["موقف تدريبي من موضوع الدرس.", "A case study for this lesson."]
  };
  const example = practiceExamples[number];
  if (!example) return null;
  const [labId, operation, stepId = "apply"] = example;
  const lab = labs.get(labId);
  const step = lab?.steps.find(candidate => candidate.id === stepId && candidate.kind === "sql");
  if (!step || typeof step.example !== "string" || step.depends?.length) return null;
  const cases = step.cases || [];
  return {
    operation, lessonNumber: number, fixture: lab.fixture, tableName: step.table || lab.fixture.tables[0]?.name,
    sql: step.example, verify: step.verify, params: cases[0]?.params, setup: cases[0]?.setup,
    alternateCases: cases.slice(1), ordered: step.ordered, task: step.task,
    labId, labTitle: lab.title, source: ["مثال من تمرين مرتبط بالدرس.", "Example from a related Practice exercise."]
  };
}

const CHAPTER_PRACTICE_LABS: Record<string, string> = {
  "dbms-ch01-fundamentals": "student-filter",
  "dbms-ch02-concepts-architecture": "sql-category-table",
  "dbms-ch03-erd-modeling": "library-loans",
  "phase-0-foundations": "sql-titles-prices",
  "phase-1-data-thinking": "sql-stock-value",
  "phase-2-system-analysis": "student-departments",
  "phase-3-database-design": "library-loans",
  "phase-4-sql-basics": "student-filter",
  "phase-5-reporting": "department-count",
  "phase-6-relations": "student-departments",
  "phase-7-schema-data": "stock-update",
  "phase-8-advanced-sql": "sql-above-average",
  "phase-9-normalization": "sql-composite-pk",
  "phase-10-transactions": "stock-update",
  "phase-11-production": "sql-price-index",
  "phase-12-capstones": "library-loans"
};

export function databaseLessonPracticeLab(
  lesson: { id: string; order?: number; code?: string; steps?: readonly unknown[]; labId?: string } | null | undefined
): { labId: string; title: [string, string]; route: readonly string[] } | null {
  if (!lesson) return null;
  if (lesson.labId && labs.has(lesson.labId)) {
    const lab = labs.get(lesson.labId)!;
    return { labId: lesson.labId, title: lab.title, route: ["/practice", "sql", lesson.labId] };
  }
  const binding = databaseLessonBinding({ ...lesson, order: lesson.order ?? 0 });
  const labId = typeof binding?.["labId"] === "string" ? binding["labId"] : null;
  if (!labId || !labs.has(labId)) return null;
  const lab = labs.get(labId)!;
  return { labId, title: lab.title, route: ["/practice", "sql", labId] };
}

export function databaseChapterPracticeRecommendation(
  chapterKey: string | undefined,
  preferredLabId?: string
): { labId: string; title: [string, string]; route: readonly string[] } {
  const chosenId = (preferredLabId && labs.has(preferredLabId))
    ? preferredLabId
    : (chapterKey && CHAPTER_PRACTICE_LABS[chapterKey] && labs.has(CHAPTER_PRACTICE_LABS[chapterKey]))
      ? CHAPTER_PRACTICE_LABS[chapterKey]
      : "student-filter";
  const lab = labs.get(chosenId)!;
  return { labId: chosenId, title: lab.title, route: ["/practice", "sql", chosenId] };
}
