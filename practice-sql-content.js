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
    goal: ["اختار الأعمدة، صفّي الصفوف، وبعدها رتّب النتيجة.", "Choose columns, filter rows, then sort the result."],
    sketch: [["جدول Students", "Students table"], ["الاسم والدرجة", "Name and score"], ["درجة 80 أو أعلى", "Score of at least 80"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد عمود الدرجة", "Find the score column"],
        task: ["عايز تعرف مين وصل لـ80. تبص على أنهي عمود في Students؟", "You want to know who reached 80. Which Students column tells you?"],
        options: [["Name", "Name"], ["Score", "Score"]], correct: 1,
        hint: ["Name يعرّف الشخص. Score فيه الرقم اللي هتقارنه.", "Name identifies the student. Score holds the number you'll compare."],
        table: "Students"
      },
      {
        id: "columns", kind: "sql", table: "Students",
        title: ["طلّع اسْم ودرجة كل طالب", "Select each student's name and score"],
        task: ["اكتب SELECT يرجّع Name وScore بالترتيب ده من Students.", "Select Name and Score in that order from Students."],
        hint: ["الأعمدة اللي هتظهر بتتكتب بعد SELECT.", "List the output columns after SELECT."],
        example: "SELECT Name, Score FROM Students;",
        rows: school.tables[1].rows.map(([, name, , score]) => [name, score])
      },
      {
        id: "filter", kind: "sql", table: "Students", starter: "SELECT Name, Score FROM Students\n",
        title: ["سيب بس اللي جاب 80 أو أكتر", "Keep scores of 80 and above"],
        task: ["أضف شرط WHERE على الدرجة وراقب الصفوف اللي اختفت.", "Add a WHERE condition on the score and watch which rows disappear."],
        hint: ["استخدم >= علشان الحد نفسه يدخل في النتيجة.", "Use >= so the boundary value belongs in the result."],
        example: "SELECT Name, Score FROM Students WHERE Score >= 80;",
        rows: [["Mariam", 84], ["Ali", 91], ["Omar", 81], ["Hana", 80]]
      },
      {
        id: "order", kind: "sql", starterFrom: "filter", ordered: true,
        title: ["اعرض الأعلى درجة الأول", "Show the highest score first"],
        task: ["احتفظ بنفس الشرط وأضف ترتيبًا تنازليًا حسب Score.", "Keep the same filter and sort by Score, highest first."],
        hint: ["ORDER BY ييجي بعد WHERE. استخدم DESC للترتيب التنازلي.", "ORDER BY follows WHERE. Use DESC for descending order."],
        example: "SELECT Name, Score FROM Students WHERE Score >= 80 ORDER BY Score DESC;",
        rows: [["Ali", 91], ["Mariam", 84], ["Omar", 81], ["Hana", 80]]
      }
    ]
  },
  {
    id: "student-departments",
    title: ["اسم الطالب جنب اسم القسم", "Show students with their departments"],
    goal: ["اتبع نفس الرقم بين جدولين واستخدم JOIN لإظهار الاسم.", "Follow a matching ID across two tables and use JOIN to show the name."],
    sketch: [["Students.DepartmentId", "Students.DepartmentId"], ["نفس الرقم", "Matching ID"], ["Departments.Id", "Departments.Id"]],
    fixture: school,
    steps: [
      {
        id: "match", kind: "choice", title: ["وصل الصف بالقسم الصحيح", "Match the student to a department"],
        task: ["مريم عندها DepartmentId بقيمة 1. تلاقي اسم القسم في أنهي صف؟", "Mariam's DepartmentId is 1. Which department row names it?"],
        options: [["Departments.Id = 2", "Departments.Id = 2"], ["Departments.Id = 1", "Departments.Id = 1"]], correct: 1,
        hint: ["قارن الرقم الموجود في DepartmentId برقم Id في Departments.", "Match DepartmentId against Id in Departments."],
        table: "Departments"
      },
      {
        id: "join", kind: "sql", table: "Students",
        starter: "SELECT s.Name, d.DepartmentName\nFROM Students AS s\nJOIN Departments AS d ON ",
        title: ["اكتب شرط المطابقة", "Write the join condition"],
        task: ["كمّل ON بمساواة العمود اللي شايل رقم القسم مع Id في جدول الأقسام.", "Complete ON by equating the student's department key with the department ID."],
        hint: ["s يشير للطلاب وd للأقسام. حدّد العمود من كل جدول.", "s names Students and d names Departments. Pick a column from each."],
        example: "SELECT s.Name, d.DepartmentName FROM Students AS s JOIN Departments AS d ON s.DepartmentId = d.Id;",
        rows: [["Mariam", "Web"], ["Ali", "Data"], ["Nour", "Web"], ["Omar", "Data"], ["Hana", "Design"]]
      },
      {
        id: "one-department", kind: "sql", starterFrom: "join",
        title: ["اعرض طلاب قسم Web بس", "Show just the Web department students"],
        task: ["ضيف شرطًا على اسم القسم بعد المطابقة.", "Filter by the department name after matching the rows."],
        hint: ["WHERE d.DepartmentName = 'Web' بيحدّد اسم القسم.", "Use a WHERE condition on d.DepartmentName."],
        example: "SELECT s.Name, d.DepartmentName FROM Students AS s JOIN Departments AS d ON s.DepartmentId = d.Id WHERE d.DepartmentName = 'Web';",
        rows: [["Mariam", "Web"], ["Nour", "Web"]]
      }
    ]
  },
  {
    id: "unassigned-students",
    title: ["مين لسه من غير قسم؟", "Find students without a department"],
    goal: ["احتفظ بكل الطلاب وخد بالك من الصف اللي ملوش مطابق.", "Keep every student and spot the one with no matching department."],
    sketch: [["كل الطلاب", "All students"], ["المطابق منهم له قسم", "Matched students have a department"], ["سلمى بدون قسم", "Salma has no department"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", table: "Students",
        title: ["اعرف الصف اللي لازم يفضل ظاهر", "Identify the row you need to retain"],
        task: ["سلمى لسه ما اختارتش قسم. عايزينها تظهر في التقرير علشان نتابعها. أنهي جدول يحتفظ بكل الطلاب؟", "Salma hasn't picked a department. The report should still show her. Which table contains every student?"],
        options: [["Departments", "Departments"], ["Students", "Students"]], correct: 1,
        hint: ["ابدأ من السجل اللي محتاج تحافظ على كل صفوفه.", "Start from the table whose rows must all remain."]
      },
      {
        id: "left", kind: "sql", table: "Students",
        starter: "SELECT s.Name, d.DepartmentName\nFROM Students s\n____ JOIN Departments d ON s.DepartmentId = d.Id",
        title: ["خلي الطالب موجود حتى لو القسم ناقص", "Keep students even when the department is missing"],
        task: ["استبدل الفراغ بنوع الربط اللي يحتفظ بالصفوف من Students.", "Replace the blank with the join type that preserves Students rows."],
        hint: ["Students مكتوب على شمال عملية الربط. جرّب LEFT JOIN.", "Students is on the left side of the join. Try LEFT JOIN."],
        example: "SELECT s.Name, d.DepartmentName FROM Students s LEFT JOIN Departments d ON s.DepartmentId = d.Id;",
        rows: [["Mariam", "Web"], ["Ali", "Data"], ["Nour", "Web"], ["Salma", null], ["Omar", "Data"], ["Hana", "Design"]]
      },
      {
        id: "missing", kind: "sql", starterFrom: "left",
        title: ["اعرض الصفوف اللي مالهاش مطابق", "Show only unmatched rows"],
        task: ["صفّي الناتج بحيث يفضل بس اللي Id القسم عنده NULL.", "Filter to rows whose matched department ID is NULL."],
        hint: ["مع NULL بنكتب IS NULL علشان نختبر غياب القيمة.", "Use IS NULL to test for an absent value."],
        example: "SELECT s.Name, d.DepartmentName FROM Students s LEFT JOIN Departments d ON s.DepartmentId = d.Id WHERE d.Id IS NULL;",
        rows: [["Salma", null]]
      }
    ]
  },
  {
    id: "book-search",
    title: ["ابحث في فهرس المكتبة", "Search the library catalogue"],
    goal: ["ضيّق النتيجة بجزء من الاسم ونطاق سعر.", "Narrow results using part of a title and a price range."],
    sketch: [["كتب المكتبة", "Library books"], ["الاسم يبدأ بجملة البحث", "Title begins with the search term"], ["ميزانية محددة", "Price range"]],
    fixture: library,
    steps: [
      {
        id: "prefix", kind: "sql", table: "Books", starter: "SELECT Title, Price FROM Books\n",
        title: ["دور على عنوان يبدأ بـ CSS", "Find a title beginning with CSS"],
        task: ["أضف WHERE مع LIKE واحتفظ بجزء العنوان اللي بيبدأ بـ CSS.", "Use WHERE with LIKE to keep titles beginning with CSS."],
        hint: ["ضع % بعد CSS علشان يمثّل أي حروف بعدها.", "Put % after CSS to match any following characters."],
        example: "SELECT Title, Price FROM Books WHERE Title LIKE 'CSS%';",
        rows: [["CSS Layout", 70]]
      },
      {
        id: "budget", kind: "sql", table: "Books",
        title: ["صفّي الكتب حسب الميزانية", "Filter books by budget"],
        task: ["اكتب استعلام جديد يختار Title وPrice لو السعر بين 60 و80 شامل الحدّين.", "Write a new query selecting Title and Price from 60 through 80, including both boundaries."],
        hint: ["BETWEEN 60 AND 80 تشمل 60 و80.", "BETWEEN 60 AND 80 includes both limits."],
        example: "SELECT Title, Price FROM Books WHERE Price BETWEEN 60 AND 80;",
        rows: [["CSS Layout", 70], ["SQL Starter", 60], ["C# Starter", 80]]
      },
      {
        id: "cheap-first", kind: "sql", starterFrom: "budget", ordered: true,
        title: ["قدّم الاختيار الأقل سعرًا", "Put the cheapest match first"],
        task: ["أضف ترتيبًا تصاعديًا حسب السعر لنفس نتيجة الميزانية.", "Sort the same budget results by price, low to high."],
        hint: ["ORDER BY Price ASC يخلّي الرقم الأصغر الأول.", "ORDER BY Price ASC puts the smallest price first."],
        example: "SELECT Title, Price FROM Books WHERE Price BETWEEN 60 AND 80 ORDER BY Price ASC;",
        rows: [["SQL Starter", 60], ["CSS Layout", 70], ["C# Starter", 80]]
      }
    ]
  },
  {
    id: "department-count",
    title: ["احسب عدد الطلاب في كل قسم", "Count students per department"],
    goal: ["حوّل صفوف الطلاب لمجموعات، وبعدين اختار المجموعات الأكبر.", "Group student rows before choosing the larger groups."],
    sketch: [["Students", "Students"], ["مجموعة لكل DepartmentId", "One group per DepartmentId"], ["عدد في كل مجموعة", "A count for each group"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد مفتاح المجموعة", "Choose the group key"],
        task: ["عايز صف لكل قسم. المفروض تجمع الطلاب اللي مشتركين في إيه؟", "You want one row per department. What do students in the same department share?"],
        options: [["DepartmentId", "DepartmentId"], ["Score", "Score"]], correct: 0,
        table: "Students", hint: ["رقم القسم يتكرر عند الطلاب اللي في نفس القسم.", "Students in one department share its ID."]
      },
      {
        id: "group", kind: "sql", table: "Students",
        starter: "SELECT DepartmentId, COUNT(*) AS Total\nFROM Students\nWHERE DepartmentId IS NOT NULL\n",
        title: ["طلّع عداد لكل قسم", "Return a count for each department"],
        task: ["كمّل الاستعلام بسطر GROUP BY يكوّن مجموعة لكل DepartmentId.", "Add a GROUP BY line to make one group per DepartmentId."],
        hint: ["COUNT(*) يعدّ الصفوف داخل كل مجموعة بعد التقسيم.", "COUNT(*) counts the rows in each group."],
        example: "SELECT DepartmentId, COUNT(*) AS Total FROM Students WHERE DepartmentId IS NOT NULL GROUP BY DepartmentId;",
        rows: [[1, 2], [2, 2], [3, 1]]
      },
      {
        id: "having", kind: "sql", starterFrom: "group",
        title: ["سيب الأقسام اللي فيها اتنين أو أكتر", "Keep departments with at least two students"],
        task: ["ضيف شرطًا على العدد بعد التجميع.", "Filter by the count after grouping."],
        hint: ["HAVING يفحص المجموعة بعد ما COUNT حسب عددها.", "HAVING checks a group after COUNT computes its size."],
        example: "SELECT DepartmentId, COUNT(*) AS Total FROM Students WHERE DepartmentId IS NOT NULL GROUP BY DepartmentId HAVING COUNT(*) >= 2;",
        rows: [[1, 2], [2, 2]]
      }
    ]
  },
  {
    id: "library-loans",
    title: ["صمّم تسجيل استعارة كتاب", "Design a library loan record"],
    goal: ["اكتب جدول الاستعارات، اربطه بالكتب، وسجّل أول استعارة.", "Create a loan table, reference Books, and record the first loan."],
    sketch: [["Books.Id", "Books.Id"], ["المفتاح الخارجي في Loans", "Foreign key in Loans"], ["سجل لكل استعارة", "One row per loan"]],
    fixture: library,
    steps: [
      {
        id: "plan", kind: "choice", table: "Books", title: ["حدّد مكان المفتاح الخارجي", "Place the foreign key"],
        task: ["الكتاب ممكن يظهر في أكتر من استعارة. مين اللي هيحتفظ برقم الكتاب؟", "A book can appear in many loans. Which table stores the book ID as a reference?"],
        options: [["Books", "Books"], ["Loans", "Loans"]], correct: 1,
        hint: ["كل سجل استعارة يشير لكتاب واحد. الإشارة مكانها سجل الاستعارة.", "Each loan points to one book. The reference goes in the loan row."]
      },
      {
        id: "create", kind: "sql", table: "Books",
        starter: "CREATE TABLE Loans (\n  Id INTEGER PRIMARY KEY,\n  BookId INTEGER NOT NULL\n);",
        title: ["امنع استعارة كتاب مش موجود", "Require a real book reference"],
        task: ["اضبط BookId كمفتاح خارجي يشير إلى Books(Id).", "Make BookId a foreign key referencing Books(Id)."],
        hint: ["أضف REFERENCES Books(Id) في سطر BookId أو استخدم FOREIGN KEY منفصل.", "Add REFERENCES Books(Id) after BookId or use a separate FOREIGN KEY clause."],
        example: "CREATE TABLE Loans (Id INTEGER PRIMARY KEY, BookId INTEGER NOT NULL REFERENCES Books(Id));",
        verify: 'SELECT "from" AS LoanColumn, "table" AS TargetTable, "to" AS TargetColumn FROM pragma_foreign_key_list(\'Loans\');',
        rows: [["BookId", "Books", "Id"]]
      },
      {
        id: "insert", kind: "sql", depends: ["create"],
        title: ["سجّل استعارة للكتاب رقم 2", "Record a loan for book 2"],
        task: ["أضف صفًا إلى Loans برقم استعارة 1 ورقم كتاب 2.", "Insert a Loans row with loan ID 1 and book ID 2."],
        hint: ["اذكر Id وBookId بالترتيب، وبعد VALUES اكتب القيم بنفس الترتيب.", "List Id and BookId, then give the values in the same order."],
        example: "INSERT INTO Loans (Id, BookId) VALUES (1, 2);",
        verify: "SELECT l.Id AS LoanId, b.Title FROM Loans l JOIN Books b ON b.Id = l.BookId;",
        rows: [[1, "CSS Layout"]]
      }
    ]
  },
  {
    id: "stock-update",
    title: ["حدّث مخزون المكتبة", "Update library stock"],
    goal: ["غيّر سجلًا محددًا وبعدها احذف الأصناف غير المتاحة من قائمة التدريب.", "Change one record, then remove unavailable titles from the practice list."],
    sketch: [["اختار سجل الكتاب", "Choose the book row"], ["عدّل عدد النسخ", "Change its copy count"], ["تحقّق من باقي الصفوف", "Check the other rows"]],
    fixture: library,
    steps: [
      {
        id: "plan", kind: "choice", table: "Books", title: ["اختار شرط يوصل لكتاب واحد", "Choose a condition for one book"],
        task: ["عايز تغيّر الكتاب رقم 2 من غير ما تغيّر كمية باقي الكتب. تستخدم أنهي شرط؟", "Change book 2's quantity while keeping every other quantity. Which condition targets it?"],
        options: [["WHERE Copies > 0", "WHERE Copies > 0"], ["WHERE Id = 2", "WHERE Id = 2"]], correct: 1,
        hint: ["Id مفتاح فريد يوصل لصف واحد.", "Id is a unique key for one row."]
      },
      {
        id: "update", kind: "sql", table: "Books",
        title: ["أنقص نسخة من الكتاب رقم 2", "Subtract one copy from book 2"],
        task: ["اكتب UPDATE يستخدم العدد الحالي ويقلّله بواحد للكتاب ده فقط.", "Write an UPDATE that subtracts one from the current count for this book."],
        hint: ["في SET استخدم Copies = Copies - 1، وخلي WHERE يحدد الكتاب.", "Set Copies = Copies - 1 and use WHERE to pick the book."],
        example: "UPDATE Books SET Copies = Copies - 1 WHERE Id = 2;",
        verify: "SELECT Id, Title, Copies FROM Books ORDER BY Id;",
        rows: [[1, "HTML Basics", 2], [2, "CSS Layout", 2], [3, "JavaScript", 0], [4, "SQL Starter", 4], [5, "C# Starter", 1]],
        ordered: true
      },
      {
        id: "delete", kind: "sql", depends: ["update"],
        title: ["شيل من القائمة اللي ملوش نسخ", "Remove titles that have zero copies"],
        task: ["اكتب DELETE بشرط يحذف الصفوف اللي Copies فيها تساوي صفر.", "Write a DELETE condition that removes rows with zero copies."],
        hint: ["استخدم WHERE Copies = 0 علشان تفضل كل الكتب المتاحة.", "Use WHERE Copies = 0 to keep available books in the table."],
        example: "DELETE FROM Books WHERE Copies = 0;",
        verify: "SELECT Id, Title, Copies FROM Books ORDER BY Id;",
        rows: [[1, "HTML Basics", 2], [2, "CSS Layout", 2], [4, "SQL Starter", 4], [5, "C# Starter", 1]],
        ordered: true
      }
    ]
  }
];
