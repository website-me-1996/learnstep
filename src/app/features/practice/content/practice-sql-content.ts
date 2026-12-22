// @ts-nocheck — Verbatim practice content migrated from root.
export const school = {
  tables: [
    {
      name: "Departments", columns: ["Id", "DepartmentName"],
      definition: "Id INTEGER PRIMARY KEY, DepartmentName TEXT NOT NULL",
      rows: [[1, "Web"], [2, "Data"], [3, "Design"]]
    },
    {
      name: "Students", columns: ["Id", "Name", "DepartmentId", "Score"],
      definition: "Id INTEGER PRIMARY KEY, Name TEXT NOT NULL, DepartmentId INTEGER REFERENCES Departments(Id), Score INTEGER NOT NULL",
      rows: [[1, "Mariam", 1, 84], [2, "Ali", 2, 91], [3, "Nour", 1, 72], [4, "Salma", null, 67], [5, "Omar", 2, 81], [6, "Hana", 3, 80]]
    }
  ]
};

export const library = {
  tables: [
    {
      name: "Books", columns: ["Id", "Title", "Copies", "Price"],
      definition: "Id INTEGER PRIMARY KEY, Title TEXT NOT NULL, Copies INTEGER NOT NULL CHECK(Copies >= 0), Price INTEGER NOT NULL",
      rows: [[1, "HTML Basics", 2, 50], [2, "CSS Layout", 3, 70], [3, "JavaScript", 0, 90], [4, "SQL Starter", 4, 60], [5, "C# Starter", 1, 80]]
    }
  ]
};

export const sqlLabs = [
  {
    id: "student-filter",
    title: ["طلاب حققوا الدرجة المطلوبة", "Find students who reached the target score"],
    goal: ["اختار الأعمدة Name وScore من Students، ثم صفّي الدرجات الأعلى من أو تساوي 80، ورتّب النتيجة من الأعلى.", "Select Name and Score from Students, filter for scores of 80 or higher, then sort highest first."],
    sketch: [["جدول Students", "Students table"], ["الاسم والدرجة", "Name and score"], ["تصفية ثم ترتيب", "Filter then sort"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد عمود الدرجة", "Find the score column"],
        task: ["عايز تعرف مين وصل لدرجة 80 في جدول Students. تبص على أنهي عمود؟", "You want to check who reached 80 in the Students table. Which column holds the score?"],
        options: [["Name", "Name"], ["Score", "Score"]], correct: 1,
        hint: ["Name يعرّف اسم الطالب. Score فيه الرقم اللي هتقارنه بـ 80.", "Name holds the student's text name. Score holds the numeric grade to compare with 80."],
        detailHint: ["علشان تقارن >= 80 لازم تختار العمود الرقمي في جدول Students.", "To compare >= 80, pick the numeric column from Students."],
        table: "Students"
      },
      {
        id: "columns", kind: "sql", table: "Students",
        title: ["اعرض اسم ودرجة كل طالب", "Select each student's name and score"],
        task: ["اكتب استعلام SELECT يرجّع عمودَي Name ثم Score بالترتيب ده من جدول Students.", "Write a SELECT query that returns Name followed by Score from the Students table."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: اكتب أسماء الأعمدة بعد SELECT مفصولة بفاصلة، ثم FROM Students.", "Predict the columns and rows before running: list the columns separated by a comma after SELECT, followed by FROM Students."],
        detailHint: ["التركيب هو: SELECT Name, Score FROM اسم_الجدول; — تأكد من ترتيب الأعمدة نفسه.", "Structure: SELECT Name, Score FROM table_name; — keep the exact column order."],
        example: "SELECT Name, Score FROM Students;",
        rows: school.tables[1].rows.map(([, name, , score]) => [name, score])
      },
      {
        id: "filter", kind: "sql", table: "Students", starter: "SELECT Name, Score FROM Students\n",
        title: ["اعرض اللي جاب 80 أو أكتر بس", "Keep scores of 80 and above"],
        task: ["كمّل الاستعلام الجاهز بإضافة شرط WHERE على عمود Score لعرض الطلاب اللي درجتهم 80 أو أعلى (شامل 80).", "Add a WHERE clause on Score to keep rows where the score is 80 or higher (inclusive)."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: استخدم >= بدل > علشان الطالب اللي جاب 80 بالظبط (مثل Hana) يدخل معاك.", "Predict the columns and rows before running: use >= instead of > so a score of exactly 80 (such as Hana) is included."],
        detailHint: ["اكتب تحت السطر الجاهز شرط يبدأ بـ WHERE Score >= ثم الحد الرقمي 80.", "Add a line starting with WHERE Score >= followed by the boundary value 80."],
        example: "SELECT Name, Score FROM Students WHERE Score >= 80;",
        rows: [["Mariam", 84], ["Ali", 91], ["Omar", 81], ["Hana", 80]]
      },
      {
        id: "order", kind: "sql", starterFrom: "filter", ordered: true,
        title: ["رتّب الأعلى درجة في الأول", "Show the highest score first"],
        task: ["احتفظ بشرط WHERE السابق وأضف ORDER BY لترتيب الصفوف تنازليًا حسب عمود Score (الأعلى أولًا).", "Keep the WHERE filter and add ORDER BY to sort rows by Score from highest to lowest."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: ORDER BY بيجي بعد WHERE. الافتراضي تصاعدي، فاستخدم DESC للترتيب التنازلي.", "Predict the columns and rows before running: ORDER BY goes after WHERE. SQL defaults to ascending, so add DESC for highest first."],
        detailHint: ["أضف في آخر الاستعلام: ORDER BY Score ثم كلمة الترتيب التنازلي.", "Append ORDER BY Score followed by the descending keyword at the end of the query."],
        example: "SELECT Name, Score FROM Students WHERE Score >= 80 ORDER BY Score DESC;",
        rows: [["Ali", 91], ["Mariam", 84], ["Omar", 81], ["Hana", 80]]
      }
    ]
  },
  {
    id: "student-departments",
    title: ["اسم الطالب جنب اسم القسم", "Show students with their departments"],
    goal: ["اربط جدول Students بجدول Departments باستخدام JOIN عن طريق رقم القسم لعرض Name وDepartmentName.", "Join Students and Departments on the department ID to display Name beside DepartmentName."],
    sketch: [["جدول Students", "Students table"], ["جدول Departments", "Departments table"], ["ربط بالمعرّف", "Match by ID"]],
    fixture: school,
    steps: [
      {
        id: "match", kind: "choice", title: ["وصل الطالب بالقسم الصحيح", "Match the student to a department"],
        task: ["مريم عندها DepartmentId بقيمة 1 في Students. تلاقي اسم قسمها في أنهي صف من Departments؟", "Mariam has DepartmentId = 1 in Students. Which Departments row gives her department name?"],
        options: [["Departments.Id = 2", "Departments.Id = 2"], ["Departments.Id = 1", "Departments.Id = 1"]], correct: 1,
        hint: ["لازم الرقمين يتساووا: DepartmentId في Students مع Id في Departments.", "The two keys must match: Students.DepartmentId equals Departments.Id."],
        detailHint: ["مريم رقم قسمها 1، فدوّر على الصف اللي Id بتاعه نفس الرقم 1.", "Mariam's department ID is 1, so match the row with that exact Id."],
        table: "Departments"
      },
      {
        id: "join", kind: "sql", table: "Students",
        starter: "SELECT s.Name, d.DepartmentName\nFROM Students AS s\nJOIN Departments AS d ON ",
        title: ["اكتب شرط الربط ON", "Write the join condition"],
        task: ["كمّل السطر الجاهز بعد ON بمساواة عمود DepartmentId في s مع عمود Id في d.", "Complete the ON clause by matching the department key column in s with the Id column in d."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: s اختصار جدول Students وd اختصار Departments. اكتب العمود باسم جدوله المختصر.", "Predict the columns and rows before running: s is the alias for Students and d is the alias for Departments. Prefix each column with its alias."],
        detailHint: ["الشرط المطلوب عبارة عن طرفين بينهم علامة =: عمود رقم القسم في s ثم عمود Id في d.", "Equate the foreign key column on s with the primary key Id on d using =."],
        example: "SELECT s.Name, d.DepartmentName FROM Students AS s JOIN Departments AS d ON s.DepartmentId = d.Id;",
        rows: [["Mariam", "Web"], ["Ali", "Data"], ["Nour", "Web"], ["Omar", "Data"], ["Hana", "Design"]]
      },
      {
        id: "one-department", kind: "sql", starterFrom: "join",
        title: ["اعرض طلاب قسم Web بس", "Show just the Web department students"],
        task: ["احتفظ بربط Students وDepartments وأضف شرط WHERE على عمود d.DepartmentName ليعرض قسم 'Web' فقط.", "Keep the join and add a WHERE filter on d.DepartmentName to return only 'Web' students."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: اسم القسم نص، فحطه بين علامتي تنصيص مفردتين: 'Web'.", "Predict the columns and rows before running: department names are text, so wrap 'Web' in single quotes."],
        detailHint: ["أضف في آخر الاستعلام شرط WHERE يقارن d.DepartmentName بالقيمة النصية 'Web'.", "Add a WHERE clause comparing d.DepartmentName to the text value 'Web'."],
        example: "SELECT s.Name, d.DepartmentName FROM Students AS s JOIN Departments AS d ON s.DepartmentId = d.Id WHERE d.DepartmentName = 'Web';",
        rows: [["Mariam", "Web"], ["Nour", "Web"]]
      }
    ]
  },
  {
    id: "unassigned-students",
    title: ["مين لسه من غير قسم؟", "Find students without a department"],
    goal: ["استخدم LEFT JOIN للاحتفاظ بكل صفوف Students حتى لو DepartmentId قيمته NULL.", "Use LEFT JOIN to keep all Students rows even when DepartmentId is NULL."],
    sketch: [["جدول Students", "Students table"], ["جدول Departments", "Departments table"], ["حالات بدون قسم", "Unassigned rows"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", table: "Students",
        title: ["اعرف الجدول اللي لازم يفضل كامل", "Identify the table whose rows must remain"],
        task: ["سلمى في جدول Students ولسه ما لهاش قسم. عايزينها تظهر في النتيجة. أنهي جدول يحتوي على كل الطلاب؟", "Salma is in Students with no department yet, and must still appear. Which table holds every student?"],
        options: [["Departments", "Departments"], ["Students", "Students"]], correct: 1,
        hint: ["الجدول اللي لازم نحتفظ بكل صفوفه (حتى غير المرتبطة) هو الجدول الرئيسي.", "Start from the table whose unmatched rows must stay in the result."],
        detailHint: ["Departments فيها أسماء الأقسام فقط، أما الطلاب كلهم فموجودين في جدول Students.", "Departments only lists departments; every student row lives in Students."],
      },
      {
        id: "left", kind: "sql", table: "Students",
        starter: "SELECT s.Name, d.DepartmentName\nFROM Students s\n____ JOIN Departments d ON s.DepartmentId = d.Id",
        title: ["خلّي الطالب يظهر حتى لو مالوش قسم", "Keep students even when the department is missing"],
        task: ["استبدل الفراغ ____ بنوع الربط الذي يحتفظ بكل صفوف الجدول الأيسر (Students) ويعرض NULL لو مفيش قسم.", "Replace ____ with the join type that keeps every row from the left table (Students) and fills unmatched columns with NULL."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: Students مكتوب على يسار الربط، فبنستخدم كلمة LEFT قبل JOIN.", "Predict the columns and rows before running: Students appears on the left of the join, so place LEFT before JOIN."],
        detailHint: ["احذف ____ واكتب كلمة الربط الأيسر فقط ليكتمل السطر بصيغة LEFT JOIN Departments.", "Replace ____ with LEFT so the line reads LEFT JOIN Departments."],
        example: "SELECT s.Name, d.DepartmentName FROM Students s LEFT JOIN Departments d ON s.DepartmentId = d.Id;",
        rows: [["Mariam", "Web"], ["Ali", "Data"], ["Nour", "Web"], ["Salma", null], ["Omar", "Data"], ["Hana", "Design"]]
      },
      {
        id: "missing", kind: "sql", starterFrom: "left",
        title: ["اعرض الطلاب بدون قسم فقط", "Show only unmatched rows"],
        task: ["احتفظ بـ LEFT JOIN السابق وأضف شرط WHERE يختار فقط الصفوف اللي d.Id فيها قيمته NULL.", "Keep the LEFT JOIN and add a WHERE clause selecting only rows where d.Id is NULL."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: في SQL ما بنكتبش = NULL؛ بنكتب IS NULL لاختبار القيمة المفقودة.", "Predict the columns and rows before running: in SQL, never write = NULL; use IS NULL to test for a missing value."],
        detailHint: ["أضف في نهاية الاستعلام WHERE d.Id ثم عامل فحص القيمة الفارغة IS NULL.", "Append WHERE d.Id followed by IS NULL at the end of the query."],
        example: "SELECT s.Name, d.DepartmentName FROM Students s LEFT JOIN Departments d ON s.DepartmentId = d.Id WHERE d.Id IS NULL;",
        rows: [["Salma", null]]
      }
    ]
  },
  {
    id: "book-search",
    title: ["ابحث في فهرس المكتبة", "Search the library catalogue"],
    goal: ["ابحث في جدول Books بجزء من العنوان باستخدام LIKE، ثم صفّي الكتب بنطاق سعر ورتّبها من الأرخص.", "Search the Books table by title prefix with LIKE, then filter by price range and sort lowest to highest."],
    sketch: [["جدول Books", "Books table"], ["بحث بـ LIKE", "Search with LIKE"], ["نطاق سعر وترتيب", "Price range and sort"]],
    fixture: library,
    steps: [
      {
        id: "prefix", kind: "sql", table: "Books", starter: "SELECT Title, Price FROM Books\n",
        title: ["ابحث عن كتاب يبدأ عنوانه بـ CSS", "Find books whose title starts with CSS"],
        task: ["كمّل الاستعلام على جدول Books بإضافة WHERE على عمود Title مع LIKE لعرض الصفوف اللي بيبدأ عنوانها بـ CSS (سيب سطر SELECT Title, Price كما هو).", "Add a WHERE clause on the Title column with LIKE to keep Books rows whose title starts with CSS (keep SELECT Title, Price)."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: أضف WHERE Title LIKE 'CSS%' — علامة % بعد CSS معناها أي حروف بعدها.", "Predict the columns and rows before running: add WHERE Title LIKE 'CSS%' — the % wildcard after CSS matches any remaining characters."],
        detailHint: ["اكتب تحت السطر الجاهز شرط يبدأ بـ WHERE Title LIKE ثم النمط بين علامتي تنصيص مفردتين: 'CSS%'.", "Write a line below the starter starting with WHERE Title LIKE and wrap 'CSS%' in single quotes."],
        example: "SELECT Title, Price FROM Books WHERE Title LIKE 'CSS%';",
        rows: [["CSS Layout", 70]]
      },
      {
        id: "budget", kind: "sql", table: "Books",
        title: ["صفّي الكتب حسب الميزانية", "Filter books by budget"],
        task: ["اكتب استعلامًا جديدًا على جدول Books يعرض عمودَي Title وPrice للكتب اللي عمود Price فيها بين 60 و80 (شامل 60 و80).", "Write a new query on Books returning Title and Price where Price is between 60 and 80 inclusive."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: ابدأ بـ SELECT Title, Price FROM Books ثم أضف شرط BETWEEN 60 AND 80 على Price.", "Predict the columns and rows before running: start with SELECT Title, Price FROM Books, then filter Price with BETWEEN 60 AND 80."],
        detailHint: ["عبارة BETWEEN 60 AND 80 تشمل الحدّين 60 و80 معًا (نفس معنى Price >= 60 AND Price <= 80).", "BETWEEN 60 AND 80 includes both boundaries (equivalent to Price >= 60 AND Price <= 80)."],
        example: "SELECT Title, Price FROM Books WHERE Price BETWEEN 60 AND 80;",
        rows: [["CSS Layout", 70], ["SQL Starter", 60], ["C# Starter", 80]]
      },
      {
        id: "cheap-first", kind: "sql", starterFrom: "budget", ordered: true,
        title: ["رتّب الكتب من الأرخص للأغلى", "Put the cheapest match first"],
        task: ["احتفظ باستعلام الميزانية السابق على Books وأضف ORDER BY لترتيب النتيجة تصاعديًا حسب عمود Price (الأرخص أولًا).", "Keep the previous Books budget query and add ORDER BY to sort ascending by Price (cheapest first)."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: أضف ORDER BY Price ASC في آخر الاستعلام علشان السعر الأصغر يظهر الأول.", "Predict the columns and rows before running: add ORDER BY Price ASC at the end so the lowest price appears first."],
        detailHint: ["اكتب في نهاية الاستعلام ORDER BY متبوعًا باسم عمود السعر Price ثم ASC (أو بدونه لأن التصاعدي افتراضي).", "Append ORDER BY Price ASC (or ORDER BY Price, since ascending is the default)."],
        example: "SELECT Title, Price FROM Books WHERE Price BETWEEN 60 AND 80 ORDER BY Price ASC;",
        rows: [["SQL Starter", 60], ["CSS Layout", 70], ["C# Starter", 80]]
      }
    ]
  },
  {
    id: "department-count",
    title: ["احسب عدد الطلاب في كل قسم", "Count students per department"],
    goal: ["جمّع صفوف Students حسب DepartmentId باستخدام GROUP BY، ثم صفّي المجموعات بـ HAVING.", "Group Students rows by DepartmentId using GROUP BY, then filter groups with HAVING."],
    sketch: [["جدول Students", "Students table"], ["تجميع GROUP BY", "Group with GROUP BY"], ["تصفية HAVING", "Filter with HAVING"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد مفتاح التجميع", "Choose the group key"],
        task: ["عايز صف واحد لكل قسم في Students. تجمع الطلاب اللي مشتركين في أنهي عمود؟", "You want one summary row per department in Students. Which column groups students in the same department?"],
        options: [["DepartmentId", "DepartmentId"], ["Score", "Score"]], correct: 0,
        hint: ["رقم القسم بيتكرر عند كل الطلاب اللي في نفس القسم، أما Score فبتختلف لكل طالب.", "DepartmentId is shared by all students in the same department, whereas Score varies per student."],
        detailHint: ["اختار العمود اللي يمثّل هوية القسم علشان GROUP BY تعدّ طلاب كل قسم لوحده.", "Choose the column representing the department ID so GROUP BY counts each department separately."],
        table: "Students"
      },
      {
        id: "group", kind: "sql", table: "Students",
        starter: "SELECT DepartmentId, COUNT(*) AS Total\nFROM Students\nWHERE DepartmentId IS NOT NULL\n",
        title: ["طلّع عدد الطلاب لكل قسم", "Return a count for each department"],
        task: ["كمّل الاستعلام الجاهز بإضافة سطر GROUP BY على عمود DepartmentId لتكوين مجموعة لكل قسم.", "Add a GROUP BY clause on DepartmentId to produce one count row per department."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: الاستعلام الجاهز فيه SELECT وFROM وWHERE بالفعل؛ المطلوب سطر GROUP BY فقط في الآخر.", "Predict the columns and rows before running: SELECT, FROM, and WHERE are already written; add the GROUP BY clause at the end."],
        detailHint: ["اكتب في السطر الرابع GROUP BY متبوعًا باسم العمود اللي بتجمّع عليه (DepartmentId).", "Add GROUP BY followed by the grouping column (DepartmentId) on the next line."],
        example: "SELECT DepartmentId, COUNT(*) AS Total FROM Students WHERE DepartmentId IS NOT NULL GROUP BY DepartmentId;",
        rows: [[1, 2], [2, 2], [3, 1]]
      },
      {
        id: "having", kind: "sql", starterFrom: "group",
        title: ["سيب الأقسام اللي فيها طالبين أو أكتر", "Keep departments with at least two students"],
        task: ["احتفظ بـ GROUP BY السابق وأضف شرط HAVING يعرض فقط الأقسام اللي COUNT(*) فيها 2 أو أكتر.", "Keep GROUP BY and add a HAVING clause keeping only departments with COUNT(*) >= 2."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: WHERE بتفلتر الصفوف قبل التجميع، أما HAVING فبتفلتر المجموعات بعد COUNT(*).", "Predict the columns and rows before running: WHERE filters rows before grouping; HAVING filters groups after COUNT(*)."],
        detailHint: ["أضف في آخر الاستعلام HAVING ثم قارن COUNT(*) بعلامة >= والقيمة 2.", "Append HAVING COUNT(*) compared with >= and the threshold 2."],
        example: "SELECT DepartmentId, COUNT(*) AS Total FROM Students WHERE DepartmentId IS NOT NULL GROUP BY DepartmentId HAVING COUNT(*) >= 2;",
        rows: [[1, 2], [2, 2]]
      }
    ]
  },
  {
    id: "library-loans",
    title: ["صمّم تسجيل استعارة كتاب", "Design a library loan record"],
    goal: ["أنشئ جدول Loans بمفتاح خارجي يشير إلى Books(Id)، ثم سجّل أول استعارة.", "Create a Loans table with a foreign key referencing Books(Id), then insert the first loan."],
    sketch: [["جدول Books", "Books table"], ["مفتاح خارجي", "Foreign key"], ["إضافة صف Loans", "Insert into Loans"]],
    fixture: library,
    steps: [
      {
        id: "plan", kind: "choice", table: "Books", title: ["حدّد مكان المفتاح الخارجي", "Place the foreign key"],
        task: ["الكتاب الواحد ممكن يظهر في أكتر من استعارة. أنهي جدول يخزّن عمود رقم الكتاب كمفتاح خارجي؟", "One book can appear in many loans. Which table stores the book ID as a foreign key?"],
        options: [["Books", "Books"], ["Loans", "Loans"]], correct: 1,
        hint: ["في علاقة واحد-لمتعدد، المفتاح الخارجي يتحط في جدول المتعدد (سجل الاستعارة).", "In a one-to-many relationship, the foreign key lives on the 'many' side (the loan record)."],
        detailHint: ["كل صف استعارة بيشاور على كتاب واحد؛ فعمود BookId مكانه جدول Loans.", "Each loan points to one book, so BookId belongs inside the Loans table."],
      },
      {
        id: "create", kind: "sql", table: "Books",
        starter: "CREATE TABLE Loans (\n  Id INTEGER PRIMARY KEY,\n  BookId INTEGER NOT NULL\n);",
        title: ["امنع استعارة كتاب مش موجود", "Require a real book reference"],
        task: ["عدّل تعريف جدول Loans الجاهز لتجعل عمود BookId مفتاحًا خارجيًا يشير إلى Books(Id) باستخدام REFERENCES.", "Update the starter Loans table so BookId is a foreign key referencing Books(Id) using REFERENCES."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: أضف REFERENCES Books(Id) بعد NOT NULL في سطر BookId (قبل القوس الختامي).", "Predict the columns and rows before running: add REFERENCES Books(Id) right after NOT NULL on the BookId line."],
        detailHint: ["أو أضف سطرًا منفصلًا بعد فاصلة: FOREIGN KEY (BookId) REFERENCES Books(Id).", "Alternatively, add a comma and FOREIGN KEY (BookId) REFERENCES Books(Id)."],
        example: "CREATE TABLE Loans (Id INTEGER PRIMARY KEY, BookId INTEGER NOT NULL REFERENCES Books(Id));",
        verify: 'SELECT "from" AS LoanColumn, "table" AS TargetTable, "to" AS TargetColumn FROM pragma_foreign_key_list(\'Loans\');',
        rows: [["BookId", "Books", "Id"]]
      },
      {
        id: "insert", kind: "sql", depends: ["create"],
        title: ["سجّل استعارة للكتاب رقم 2", "Record a loan for book 2"],
        task: ["اكتب INSERT INTO لإضافة صف في جدول Loans بقيمة Id تساوي 1 وBookId تساوي 2.", "Write an INSERT INTO statement adding a row to Loans with Id = 1 and BookId = 2."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: ابدأ بـ INSERT INTO Loans (Id, BookId) VALUES ثم القيمتين بنفس الترتيب.", "Predict the columns and rows before running: start with INSERT INTO Loans (Id, BookId) VALUES followed by the two numbers in the same order."],
        detailHint: ["الأرقام تُكتب بدون علامات تنصيص: ضع 1 لعمود Id ثم فاصلة ثم 2 لعمود BookId.", "Numbers are written without quotes: pass 1 for Id and 2 for BookId."],
        example: "INSERT INTO Loans (Id, BookId) VALUES (1, 2);",
        verify: "SELECT l.Id AS LoanId, b.Title FROM Loans l JOIN Books b ON b.Id = l.BookId;",
        rows: [[1, "CSS Layout"]]
      }
    ]
  },
  {
    id: "stock-update",
    title: ["حدّث مخزون المكتبة", "Update library stock"],
    goal: ["أنقص نسخة من كتاب محدد في جدول Books بـ UPDATE، ثم احذف الكتب المنتهية بـ DELETE.", "Decrement one book's copies in Books using UPDATE, then delete sold-out titles with DELETE."],
    sketch: [["جدول Books", "Books table"], ["تحديث UPDATE", "Update with WHERE"], ["حذف DELETE", "Delete with WHERE"]],
    fixture: library,
    steps: [
      {
        id: "plan", kind: "choice", table: "Books", title: ["اختار شرط يستهدف كتابًا واحدًا", "Choose a condition for one book"],
        task: ["عايز تعدّل الكتاب رقم 2 بس من غير ما تلمس باقي الكتب في Books. تستخدم أنهي شرط WHERE؟", "You want to update only book 2 without changing any other row in Books. Which WHERE condition targets it?"],
        options: [["WHERE Copies > 0", "WHERE Copies > 0"], ["WHERE Id = 2", "WHERE Id = 2"]], correct: 1,
        hint: ["عمود Id مفتاح أساسي فريد بيميز صف واحد بس، أما Copies > 0 بتطابق كتب كتير.", "Id is a unique primary key matching one row, while Copies > 0 matches multiple books."],
        detailHint: ["اختار الشرط اللي يطابق معرّف الكتاب المحدد (2).", "Pick the condition that matches the specific book ID (2)."],
      },
      {
        id: "update", kind: "sql", table: "Books",
        title: ["أنقص نسخة من الكتاب رقم 2", "Subtract one copy from book 2"],
        task: ["اكتب UPDATE على جدول Books لتعديل عمود Copies بحيث ينقص بمقدار 1 للكتاب اللي Id بتاعه يساوي 2 فقط.", "Write an UPDATE on Books that subtracts 1 from Copies only where Id = 2."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: ابدأ بـ UPDATE Books SET Copies = Copies - 1 ثم أضف شرط WHERE للكتاب رقم 2.", "Predict the columns and rows before running: start with UPDATE Books SET Copies = Copies - 1, then restrict the row with WHERE."],
        detailHint: ["لو نسيت WHERE Id = 2 كل الكتب في الجدول هتنقص نسخة! تأكد من كتابة WHERE Id = 2 في الآخر.", "Without WHERE Id = 2 every book would change! Always end the UPDATE with WHERE Id = 2."],
        example: "UPDATE Books SET Copies = Copies - 1 WHERE Id = 2;",
        verify: "SELECT Id, Title, Copies FROM Books ORDER BY Id;",
        rows: [[1, "HTML Basics", 2], [2, "CSS Layout", 2], [3, "JavaScript", 0], [4, "SQL Starter", 4], [5, "C# Starter", 1]],
        ordered: true
      },
      {
        id: "delete", kind: "sql", depends: ["update"],
        title: ["احذف الكتب اللي نسخها صفر", "Remove titles that have zero copies"],
        task: ["اكتب DELETE FROM Books مع شرط WHERE يحذف فقط الصفوف اللي عمود Copies فيها يساوي 0.", "Write DELETE FROM Books with a WHERE condition that removes only rows where Copies = 0."],
        hint: ["توقّع الأعمدة/الصفوف قبل التشغيل: ابدأ بـ DELETE FROM Books ثم حدّد الصفوف اللي هتتحذف بشرط على Copies.", "Predict the columns and rows before running: start with DELETE FROM Books, then specify which rows to remove using Copies."],
        detailHint: ["الشرط المطلوب في الآخر هو WHERE Copies = 0 حتى تظل الكتب المتاحة موجودة.", "End with WHERE Copies = 0 so every available book remains in the table."],
        example: "DELETE FROM Books WHERE Copies = 0;",
        verify: "SELECT Id, Title, Copies FROM Books ORDER BY Id;",
        rows: [[1, "HTML Basics", 2], [2, "CSS Layout", 2], [4, "SQL Starter", 4], [5, "C# Starter", 1]],
        ordered: true
      }
    ]
  }
];
