import { school, sqlLabs } from "./practice-sql-content.js";
import { expandedSqlLabs } from "./practice-expanded-sql.js";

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
const fixtureSource = ["بيانات من تطبيقات SQL، بأسماء الأعمدة المستخدمة في الدرس.", "Data from SQL Practice, with the lesson's column names."];
const posSource = ["كميات المخزون 12 و30 من بيانات مشروع الكاشير.", "Stock quantities 12 and 30 from the POS project seed."];

const nativeExamples = {
  8: ["projection", productFixture, "products"],
  50: ["projection", productFixture, "products"],
  53: ["filter", { tables: [
    { ...products, rows: products.rows.map(([id, name, category, price]) => [id, name, category, id === 3 ? 100 : price]) }
  ] }, "products"],
  62: ["aggregate", productFixture, "products"],
  65: ["group", productFixture, "products"],
  69: ["join-pilot", productFixture, "products"],
  77: ["schema", { tables: [] }, "products", "SELECT name, type, pk FROM pragma_table_info('products') ORDER BY cid;"],
  79: ["schema", { tables: [] }, "products", 'SELECT name, pk, "notnull" FROM pragma_table_info(\'products\') ORDER BY cid;'],
  84: ["write", namesFixture([]), "products", "SELECT id, product_name FROM products ORDER BY id;"],
  85: ["write", namesFixture([[1, "Notebook"], [2, "Pen"]]), "products", "SELECT id, product_name FROM products ORDER BY id;"],
  93: ["window", salesFixture, "sales"],
  100: ["transaction", stockFixture, "stock", "SELECT product_id, quantity FROM stock ORDER BY product_id;"],
  101: ["transaction", stockFixture, "stock", "SELECT product_id, quantity FROM stock ORDER BY product_id;"]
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
    sql: "SELECT s.Name, d.DepartmentName FROM Students s FULL OUTER JOIN Departments d ON s.DepartmentId = d.Id;"
  }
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

export function databaseLessonBinding(lesson) {
  if (!lesson || !/^database-\d{3}-/.test(lesson.id)) return null;
  const number = lesson.order + 1;
  if (Number(lesson.id.slice(9, 12)) !== number) return null;
  const foundation = foundationQuestions[number];
  if (foundation) return {
    operation: "foundation", fixture: school, foundation, labId: "student-departments",
    source: ["لقطة من بيانات الطلاب والأقسام في التطبيق العملي.", "A scene from the students-and-departments exercise in Practice."]
  };
  const related = relatedExamples[number];
  if (related) return {
    ...related,
    source: ["لقطة مكمّلة على بيانات تمرين مرتبط بالدرس.", "A supplementary scene using data from a related exercise."]
  };
  const native = nativeExamples[number];
  if (native) {
    const [operation, fixture, tableName, verify] = native;
    const source = number === 53
      ? ["أسعار من التطبيق العملي. سعر Bag هنا 100 عشان نجرّب حد المقارنة في الدرس.", "Practice prices. Bag is set to 100 here to test the lesson's comparison boundary."]
      : operation === "transaction" ? posSource
        : number === 84 || number === 85 ? ["حالة تدريبية لجدول products مبنية على INSERT في الدرس 84.", "A training state for products based on the INSERT in lesson 84."]
          : operation === "schema" ? ["مخطط جدول التدريب من تعريف الدرس.", "A training table schema from the lesson."]
            : fixtureSource;
    return { operation, fixture, tableName, sql: lesson.code, verify, source, original: true, ordered: operation === "transaction" || operation === "write" || operation === "schema" };
  }
  const example = practiceExamples[number];
  if (!example) return null;
  const [labId, operation, stepId = "apply"] = example;
  const lab = labs.get(labId);
  const step = lab?.steps.find(candidate => candidate.id === stepId && candidate.kind === "sql");
  if (!step || typeof step.example !== "string" || step.depends?.length) return null;
  const cases = step.cases || [];
  return {
    operation, fixture: lab.fixture, tableName: step.table || lab.fixture.tables[0]?.name,
    sql: step.example, verify: step.verify, params: cases[0]?.params, setup: cases[0]?.setup,
    alternateCases: cases.slice(1), ordered: step.ordered,
    labId, labTitle: lab.title, source: ["مثال من تمرين مرتبط بالدرس.", "Example from a related Practice exercise."]
  };
}
