// @ts-nocheck — Verbatim practice content migrated from root.
import { library, school } from "./practice-sql-content.ts";

const registrations = {
  tables: [
    {
      name: "Registrations", columns: ["Id", "Name"],
      definition: "Id INTEGER PRIMARY KEY, Name TEXT NOT NULL UNIQUE",
      rows: [[1, "Mariam"], [2, "Ali"]]
    }
  ]
};

const sales = {
  tables: [
    {
      name: "Sales", columns: ["Id", "Branch", "Product", "Quantity", "UnitPrice"],
      definition: "Id INTEGER PRIMARY KEY, Branch TEXT NOT NULL, Product TEXT NOT NULL, Quantity INTEGER, UnitPrice INTEGER",
      rows: [[1, "Cairo", "Book", 3, 50], [2, "Cairo", "Book", 1, 50], [3, "Cairo", "Pen", 2, 10], [4, "Alex", "Book", 2, 50], [5, "Alex", "Pen", 5, 10]]
    }
  ]
};

const readSalesRow = "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] row = line.Split('|');\n    string product = row[0];\n    int revenue = int.Parse(row[1]);\n";

export const combinedLabs = [
  {
    id: "department-directory",
    title: ["دليل طلاب القسم", "Build a department directory"],
    goal: ["استعلم بـ SQL عن طلاب قسم معيّن من جدولي Students وDepartments، وخلّي C# يطبع كل اسم راجع في سطر مستقل.", "Query students in a given department from Students and Departments using SQL, then let C# print each returned name on its own line."],
    sketch: [["استعلام البيانات", "Query step"], ["القيم الراجعة", "Returned values"], ["عرض الناتج", "Formatted output"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", title: ["اختار المسؤول عن اختيار الصفوف", "Choose what selects the rows"],
        task: ["عايز تجيب أسماء طلاب قسم واحد فقط من جدولي Students وDepartments. مين اللي هيقرأ الجدولين ويعمل المطابقة والتصفية؟", "You want the student names for just one department from Students and Departments. Which layer reads, joins, and filters the tables?"],
        options: [["استعلام SQL", "The SQL query"], ["سطر الطباعة في C#", "The C# print statement"]], correct: 0,
        hint: ["التصفية والربط بين الجداول بيحصلوا داخل قاعدة البيانات قبل ما البيانات توصل للبرنامج.", "Filtering and joining tables happen inside the database before rows reach the program."],
        detailHint: ["سطر الطباعة في C# مهمته تنسيق وعرض الأسماء اللي رجعت فعلًا؛ اللي بيختار الصفوف هو استعلام قاعدة البيانات.", "The C# print line only formats and displays returned names; the database query chooses which rows match."]
      },
      {
        id: "query", kind: "sql", table: "Students", ordered: true,
        title: ["خلّي اسم القسم يدخل كقيمة للاستعلام", "Accept the department name as a query parameter"],
        task: ["كمّل شرط WHERE في الاستعلام الجاهز بوضع الوسيط @department مكان ____ (بدون علامات تنصيص). هنجرّب القيمة Web ثم Data.", "Finish the WHERE condition in the starter query by replacing ____ with the parameter @department (no quotes). The lab tests Web and Data."],
        starter: "SELECT s.Name FROM Students s\nJOIN Departments d ON s.DepartmentId = d.Id\nWHERE d.DepartmentName = ____\nORDER BY s.Id;",
        hint: ["اكتب اسم الوسيط @department مباشرة مكان ____ من غير علامات تنصيص.", "Replace ____ directly with @department without wrapping it in quotes."],
        detailHint: ["الوسيط @department بيسمح للمعمل يمرّر Web في التجربة الأولى وData في التانية من غير ما تعيد كتابة الاستعلام.", "Using the @department SQL parameter lets the lab bind Web and Data into the same query."],
        example: "SELECT s.Name FROM Students s JOIN Departments d ON s.DepartmentId = d.Id WHERE d.DepartmentName = @department ORDER BY s.Id;",
        cases: [
          { params: { "@department": "Web" }, rows: [["Mariam"], ["Nour"]] },
          { params: { "@department": "Data" }, rows: [["Ali"], ["Omar"]] }
        ]
      },
      {
        id: "format", kind: "csharp", bridge: { direction: "read", query: "query" },
        title: ["اطبع كل اسم رجع من SQLite", "Print each name returned by SQLite"],
        task: ["المتغيّر name جاهز داخل حلقة while ويحمل اسم طالب واحد في كل دورة. اطبعه بالصيغة Student: Mariam باستخدام Console.WriteLine.", "The variable name is ready inside the while loop and holds one student name per pass. Print it formatted as Student: Mariam using Console.WriteLine."],
        template: "string? name;\nwhile ((name = Console.ReadLine()) != null)\n{\n    {{edit}}\n}",
        hint: ["استخدم نصًا يبدأ بـ $ علشان تدمج قيمة المتغيّر name بعد كلمة Student: ومسافة.", "Use a $-interpolated string to place name after Student: and a space."],
        detailHint: ["مرّر داخل Console.WriteLine النص المُنسّق المبدوء بـ Student: ثم مسافة ثم {name}.", "Pass an interpolated string starting with Student:, a space, and {name} into Console.WriteLine."],
        example: 'Console.WriteLine($"Student: {name}");',
        cases: [
          { params: { "@department": "Web" }, output: "Student: Mariam\nStudent: Nour" },
          { params: { "@department": "Data" }, output: "Student: Ali\nStudent: Omar" }
        ]
      }
    ]
  },
  {
    id: "library-stock-lookup",
    title: ["اعرف عدد نسخ كتاب من برنامج C#", "Look up a book's stock from C#"],
    goal: ["اقرأ اسم الكتاب في C#، نظّفه بـ Trim()، وابحث به في SQLite عبر الوسيط @title لعرض عدد النسخ.", "Read a book title in C#, trim it, and pass it as @title into SQLite to look up its available copy count."],
    sketch: [["المدخل", "Input"], ["الوسيط", "Parameter"], ["النتيجة", "Result"]],
    fixture: library,
    steps: [
      {
        id: "plan", kind: "choice", table: "Books",
        title: ["اختار القيمة اللي هتتنقل", "Choose the value to pass"],
        task: ["برنامج C# يعرف اسم الكتاب، وجدول Books في قاعدة البيانات فيه عدد النسخ. أنهي قيمة هيبعتها البرنامج للاستعلام؟", "The C# program knows the book title, and the Books table stores copy counts. Which value does the program send to the SQL query?"],
        options: [["عدد النسخ", "The copy count"], ["اسم الكتاب", "The book title"]], correct: 1,
        hint: ["قاعدة البيانات هي اللي هتدوّر وتجيب عدد النسخ لما تعرف إنت بتسأل عن أنهي كتاب.", "The database looks up the copies once you tell it which book you are asking about."],
        detailHint: ["المدخل اللي عند المستخدم هو الاسم، وعدد النسخ هو النتيجة اللي هيرجّعها جدول Books.", "The user provides the title as input; copy count is the answer returned from Books."]
      },
      {
        id: "query", kind: "sql", table: "Books",
        title: ["اكتب بحثًا يقبل اسمًا متغيرًا", "Write a lookup that accepts a changing title"],
        task: ["كمّل جملة WHERE على جدول Books بوضع الوسيط @title بعد علامة = علشان نفس الاستعلام يشتغل مع أي اسم كتاب.", "Finish the WHERE clause on Books by adding the @title parameter after = so one query works for any book title."],
        starter: "SELECT Title, Copies FROM Books WHERE Title = ",
        hint: ["اكتب @title مباشرة بعد علامة = من غير علامات تنصيص.", "Place @title directly after the = sign without quotes."],
        detailHint: ["بوجود الوسيط @title، المعمل يقدر يختبر CSS Layout ثم SQL Starter على نفس الاستعلام.", "With the @title parameter, the lab binds CSS Layout and SQL Starter into the same query."],
        example: "SELECT Title, Copies FROM Books WHERE Title = @title;",
        cases: [
          { params: { "@title": "CSS Layout" }, rows: [["CSS Layout", 3]] },
          { params: { "@title": "SQL Starter" }, rows: [["SQL Starter", 4]] }
        ]
      },
      {
        id: "lookup", kind: "csharp",
        bridge: { direction: "write", query: "query", parameter: "@title" },
        title: ["نظّف الاسم قبل ما يروح للاستعلام", "Clean the title before sending it to SQL"],
        task: ["المتغيّر title جاهز وفيه مسافات زايدة في البداية والنهاية. اطبعه بعد إزالة المسافات الطرفية بـ Trim() علشان المعمل يمرّره إلى @title.", "The title variable is ready with outer spaces. Print it after calling Trim() so the lab binds that clean value to @title."],
        template: "string title = Console.ReadLine()!;\n{{edit}}",
        hint: ["دالة Trim() بتشيل المسافات من البداية والنهاية وبتسيب المسافة اللي بين الكلمات.", "Trim() strips outer spaces while preserving spaces between words."],
        detailHint: ["استدعِ Trim() على المتغيّر title ومرّر النتيجة داخل Console.WriteLine.", "Call Trim() on title and pass the result to Console.WriteLine."],
        example: "Console.WriteLine(title.Trim());",
        cases: [
          { input: " CSS Layout   ", output: "CSS Layout", rows: [["CSS Layout", 3]] },
          { input: "  SQL Starter", output: "SQL Starter", rows: [["SQL Starter", 4]] }
        ]
      }
    ]
  },
  {
    id: "workshop-registration",
    title: ["سجّل حضور ورشة من C#", "Register a workshop guest from C#"],
    goal: ["اقرأ اسم الضيف في C#، نظّفه بـ Trim()، ومرّره إلى أمر INSERT كوسيط @name علشان يتضاف صف جديد في جدول Registrations.", "Read a guest name in C#, trim it, and bind it as the @name parameter in an INSERT statement to add a row to Registrations."],
    sketch: [["اسم الضيف", "Guest name"], ["الربط", "Binding"], ["الجدول", "Table"]],
    fixture: registrations,
    steps: [
      {
        id: "plan", kind: "choice", table: "Registrations",
        title: ["حدّد نوع التغيير في الجدول", "Choose the database action"],
        task: ["ضيف جديد وصل للورشة وعايزين نسجّله في جدول Registrations. إيه الإجراء المناسب على الجدول؟", "A new guest arrived for the workshop and needs to be recorded in Registrations. Which table action fits?"],
        options: [["إضافة صف", "Insert a row"], ["عرض آخر صف", "Display the last row"]], correct: 0,
        hint: ["كل ضيف جديد بيتحفظ كسجل جديد داخل جدول Registrations.", "Every new guest is stored as a brand-new record inside Registrations."],
        detailHint: ["عرض آخر صف بيقرأ بيانات قديمة فقط ومش بيسجّل الضيف الجديد.", "Displaying the last row only reads existing data without registering the new guest."]
      },
      {
        id: "insert", kind: "sql", table: "Registrations", ordered: true,
        title: ["جهّز إدخال الاسم كوسيط", "Use a parameter for the guest name"],
        task: ["كمّل أمر INSERT INTO Registrations (Name) VALUES (____); بوضع الوسيط @name مكان ____. عمود Id بيتولّد تلقائيًا.", "Complete INSERT INTO Registrations (Name) VALUES (____); by replacing ____ with the @name SQL parameter. Id is assigned automatically."],
        starter: "INSERT INTO Registrations (Name) VALUES (____);",
        hint: ["اكتب الوسيط @name مكان ____ داخل القوسين علشان INSERT تقبل أي اسم ضيف من C#.", "Place the SQL parameter @name inside the parentheses of INSERT into Registrations so C# can supply any guest name."],
        detailHint: ["الوسيط @name بيمثّل قيمة عمود Name في جدول Registrations، وبيمنع أي مشكلة مع أسماء فيها علامة اقتباس مثل O'Neil.", "The @name parameter safely binds the Name value in Registrations, including names containing apostrophes like O'Neil."],
        example: "INSERT INTO Registrations (Name) VALUES (@name);",
        verify: "SELECT Id, Name FROM Registrations ORDER BY Id;",
        cases: [
          { params: { "@name": "Hana" }, rows: [[1, "Mariam"], [2, "Ali"], [3, "Hana"]] },
          { params: { "@name": "O'Neil" }, rows: [[1, "Mariam"], [2, "Ali"], [3, "O'Neil"]] }
        ]
      },
      {
        id: "submit", kind: "csharp",
        bridge: { direction: "write", query: "insert", parameter: "@name" },
        title: ["مرّر الاسم اللي كتبه الضيف", "Pass the name the guest entered"],
        task: ["المتغيّر guest جاهز. اطبعه بعد إزالة المسافات من الطرفين بـ Trim() (واحتفظ بعلامة الاقتباس إن وجدت). المعمل هيربط الناتج في @name.", "guest is ready. Print it after Trim() (keep any apostrophe inside the name). The lab binds the output into @name."],
        template: "string guest = Console.ReadLine()!;\n{{edit}}",
        hint: ["استخدم Trim() على guest فقط بدون ما تعدّل الحروف أو علامات الاقتباس اللي جواه.", "Call Trim() on guest without altering internal letters or apostrophes."],
        detailHint: ["اطبع ناتج Trim() على المتغيّر guest عبر Console.WriteLine.", "Print the trimmed guest variable using Console.WriteLine."],
        example: "Console.WriteLine(guest.Trim());",
        cases: [
          { input: "  Hana  ", output: "Hana", rows: [[1, "Mariam"], [2, "Ali"], [3, "Hana"]] },
          { input: "O'Neil", output: "O'Neil", rows: [[1, "Mariam"], [2, "Ali"], [3, "O'Neil"]] }
        ]
      }
    ]
  },
  {
    id: "sales-by-branch",
    title: ["طلّع تقرير مبيعات الفرع", "Build a branch sales report"],
    goal: ["اجمع إيرادات كل منتج داخل فرع معيّن في جدول Sales باستخدام SQL، وبعدين اعرض كل سطر وإجمالي الفرع في C#.", "Sum each product's revenue for one branch in Sales using SQL, then print each product line and the branch total in C#."],
    sketch: [["بيانات البيع", "Sales rows"], ["تجميع", "Grouping"], ["التقرير", "Report"]],
    fixture: sales,
    steps: [
      {
        id: "plan", kind: "choice", table: "Sales",
        title: ["احسب قيمة عملية واحدة", "Calculate one sale's value"],
        task: ["فرع القاهرة باع 3 كتب وسعر الكتاب الواحد 50. قيمة العملية دي كام؟", "The Cairo branch sold 3 books at 50 each. What is the total value of that single sale?"],
        options: [["150", "150"], ["53", "53"]], correct: 0,
        hint: ["إيراد العملية = الكمية مضروبة في سعر الوحدة.", "Revenue equals quantity multiplied by unit price."],
        detailHint: ["جمع 3 + 50 مش بيدّي قيمة البيع؛ اضرب 3 في 50.", "Adding 3 and 50 does not give revenue; multiply 3 by 50."]
      },
      {
        id: "group", kind: "sql", table: "Sales", ordered: true,
        title: ["اجمع قيمة البيع لكل منتج", "Sum each product's sales value"],
        task: ["استبدل ____ في استعلام جدول Sales بتعبير يجمع (الكمية Quantity × سعر الوحدة UnitPrice) لكل منتج. باقي الاستعلام جاهز.", "Replace ____ in the Sales query with an expression that sums Quantity * UnitPrice for each product. The rest is ready."],
        starter: "SELECT Product, ____ AS Revenue\nFROM Sales WHERE Branch = @branch\nGROUP BY Product ORDER BY Product;",
        hint: ["استخدم دالة التجميع SUM واحسب حاصل ضرب العمودين Quantity وUnitPrice جواها.", "Use SUM and multiply Quantity by UnitPrice inside its parentheses."],
        detailHint: ["ضع التعبير SUM(Quantity * UnitPrice) مكان ____ مباشرة قبل كلمة AS Revenue.", "Put SUM(Quantity * UnitPrice) right where ____ sits before AS Revenue."],
        example: "SELECT Product, SUM(Quantity * UnitPrice) AS Revenue FROM Sales WHERE Branch = @branch GROUP BY Product ORDER BY Product;",
        cases: [
          { params: { "@branch": "Cairo" }, rows: [["Book", 200], ["Pen", 20]] },
          { params: { "@branch": "Alex" }, rows: [["Book", 100], ["Pen", 50]] }
        ]
      },
      {
        id: "lines", kind: "csharp", bridge: { direction: "read", query: "group" },
        title: ["اكتب سطر التقرير لكل منتج", "Print a report line for each product"],
        task: ["المتغيّران product وrevenue جاهزان داخل الحلقة لكل صف راجع من SQLite. اطبع كل صف بصيغة Book: 200 باستخدام Console.WriteLine.", "product and revenue are ready inside the loop for each SQLite row. Print each line formatted as Book: 200 using Console.WriteLine."],
        template: readSalesRow + "    {{edit}}\n}",
        hint: ["استخدم نصًا يبدأ بـ $ علشان تدمج product ثم نقطتين ومسافة ثم revenue.", "Use a $-interpolated string to print product, a colon and space, and revenue."],
        detailHint: ["مرّر إلى Console.WriteLine الصيغة المُنسّقة المبدوءة بـ $ والتي تحتوي على {product}: {revenue}.", "Pass a $-interpolated string combining {product}, colon-space, and {revenue} into Console.WriteLine."],
        example: 'Console.WriteLine($"{product}: {revenue}");',
        cases: [
          { params: { "@branch": "Cairo" }, output: "Book: 200\nPen: 20" },
          { params: { "@branch": "Alex" }, output: "Book: 100\nPen: 50" }
        ]
      },
      {
        id: "total", kind: "csharp", bridge: { direction: "read", query: "group" },
        title: ["زوّد إجمالي الفرع", "Add the branch total"],
        task: ["المتغيّرات grandTotal = 0 وrevenue جاهزان، والكود بعد الحلقة بيطبع الإجمالي. اكتب السطر اللي بيجمع revenue على grandTotal في كل دورة.", "grandTotal = 0 and revenue are ready, and the line after the loop prints the total. Add revenue into grandTotal on each pass."],
        template: "int grandTotal = 0;\n" + readSalesRow + '    {{lines}}\n    {{edit}}\n}\nConsole.WriteLine($"Total: {grandTotal}");',
        hint: ["استخدم معامل الجمع والتخزين += علشان تراكم كل قيمة revenue في grandTotal.", "Use the += compound operator to accumulate each revenue into grandTotal."],
        detailHint: ["اكتب جملة واحدة فقط داخل الحلقة تضيف revenue إلى grandTotal من غير ما تعيد تعريف grandTotal أو تطبع.", "Write one statement inside the loop adding revenue to grandTotal without redeclaring or printing it."],
        example: "grandTotal += revenue;",
        cases: [
          { params: { "@branch": "Cairo" }, output: "Book: 200\nPen: 20\nTotal: 220" },
          { params: { "@branch": "Alex" }, output: "Book: 100\nPen: 50\nTotal: 150" }
        ]
      }
    ]
  }
];
