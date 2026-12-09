import { library, school } from "./practice-sql-content.js";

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
    goal: ["استعلم بـSQL عن طلاب القسم، وخلّي C# يعرض الأسماء اللي رجعت.", "Query the students in a department and let C# display the returned names."],
    sketch: [["SQL يختار القسم", "SQL filters by department"], ["أسماء ترجع من الجدول", "Names returned by SQLite"], ["C# يطبع اسمًا في كل سطر", "C# prints one name per line"]],
    fixture: school,
    steps: [
      {
        id: "plan", kind: "choice", title: ["اختار المسؤول عن اختيار الصفوف", "Choose what selects the rows"],
        task: ["عايز أسماء قسم واحد. مين هيقرأ Students وDepartments ويعمل المطابقة؟", "You want names for a single department. What reads Students and Departments and joins them?"],
        options: [["استعلام SQL", "The SQL query"], ["سطر الطباعة في C#", "The C# print statement"]], correct: 0,
        hint: ["الاستعلام يحدد الصفوف، وبعدها C# يستقبل الناتج ويعرضه.", "The query selects the rows. C# receives and displays the result."]
      },
      {
        id: "query", kind: "sql", table: "Students", ordered: true,
        title: ["خلّي اسم القسم يدخل كقيمة للاستعلام", "Accept the department name as a query parameter"],
        task: ["كمّل شرط WHERE باستخدام @department. هنجرب القيمة Web ثم Data.", "Finish the WHERE condition with @department. The lab tries Web and Data."],
        starter: "SELECT s.Name FROM Students s\nJOIN Departments d ON s.DepartmentId = d.Id\nWHERE d.DepartmentName = ____\nORDER BY s.Id;",
        hint: ["اكتب @department مكان الفراغ من غير علامات تنصيص.", "Replace the blank with @department, without quotes."],
        example: "SELECT s.Name FROM Students s JOIN Departments d ON s.DepartmentId = d.Id WHERE d.DepartmentName = @department ORDER BY s.Id;",
        cases: [
          { params: { "@department": "Web" }, rows: [["Mariam"], ["Nour"]] },
          { params: { "@department": "Data" }, rows: [["Ali"], ["Omar"]] }
        ]
      },
      {
        id: "format", kind: "csharp", bridge: { direction: "read", query: "query" },
        title: ["اطبع كل اسم رجع من SQLite", "Print each name returned by SQLite"],
        task: ["الاستعلام اللي كتبته بيوصل الأسماء للحلقة سطرًا سطرًا. اطبع Student: قبل كل اسم.", "Your SQL query feeds one name per line into the loop. Print Student: before each name."],
        template: "string? name;\nwhile ((name = Console.ReadLine()) != null)\n{\n    {{edit}}\n}",
        hint: ["في كل دورة name يحمل اسم طالب من نتيجة SQL.", "On each pass, name holds one student from the SQL result."],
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
    goal: ["استقبل اسم الكتاب في C# وشغّل بحث SQL بالاسم اللي الناتج بيحمله.", "Read a title in C# and run a SQL lookup with the returned value."],
    sketch: [["C# يهيّئ الاسم", "C# prepares the title"], ["@title يدخل الاستعلام", "@title feeds the query"], ["قاعدة البيانات ترجع عدد النسخ", "SQLite returns the quantity"]],
    fixture: library,
    steps: [
      {
        id: "plan", kind: "choice", table: "Books",
        title: ["اختار القيمة اللي هتتنقل", "Choose the value to pass"],
        task: ["البرنامج يعرف اسم الكتاب، وقاعدة البيانات تعرف عدد نسخه. إيه اللي هيروح للاستعلام؟", "The program knows the title, and the database stores the copies. What does the query need from the program?"],
        options: [["عدد النسخ", "The copy count"], ["اسم الكتاب", "The book title"]], correct: 1,
        hint: ["ابعت اسم الكتاب ودع الاستعلام يجيب عدد النسخ.", "Pass the title so the query can return its copy count."]
      },
      {
        id: "query", kind: "sql", table: "Books",
        title: ["اكتب بحثًا يقبل اسمًا متغيرًا", "Write a lookup that accepts a changing title"],
        task: ["كمّل الشرط باستخدام @title عشان نفس الاستعلام يشتغل لأكثر من اسم.", "Use @title in the condition so one query works for different book names."],
        starter: "SELECT Title, Copies FROM Books WHERE Title = ",
        hint: ["@title مكان القيمة اللي المعمل هيمررها لقاعدة البيانات.", "@title is the parameter whose value the lab passes to SQLite."],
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
        task: ["اطبع title بعد إزالة المسافات من البداية والنهاية. المعمل هيمرر السطر نفسه في @title.", "Print title without leading or trailing spaces. The lab binds that line to @title."],
        template: "string title = Console.ReadLine()!;\n{{edit}}",
        hint: ["Trim تشيل المسافات على الطرفين وتسيب المسافة بين كلمتين.", "Trim removes spaces at the ends while keeping spaces between words."],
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
    goal: ["خذ الاسم من البرنامج، مرّره كوسيط، وشوف السجل اللي اتضاف فعلًا.", "Read a name in C#, bind it as a parameter, and see the record SQLite inserted."],
    sketch: [["اسم داخل C#", "Name in C#"], ["@name", "@name"], ["صف جديد في Registrations", "New row in Registrations"]],
    fixture: registrations,
    steps: [
      {
        id: "plan", kind: "choice", table: "Registrations",
        title: ["حدّد نوع التغيير في الجدول", "Choose the database action"],
        task: ["ضيف جديد وصل. محتاج إيه في Registrations؟", "A new guest arrives. What should happen in Registrations?"],
        options: [["إضافة صف", "Insert a row"], ["عرض آخر صف", "Display the last row"]], correct: 0,
        hint: ["الاسم الجديد لازم يتسجّل في صف جديد.", "The new guest needs a new row."]
      },
      {
        id: "insert", kind: "sql", table: "Registrations", ordered: true,
        title: ["جهّز إدخال الاسم كوسيط", "Use a parameter for the guest name"],
        task: ["كمّل INSERT وأضف قيمة @name في Name. رقم الصف هيتولّد تلقائيًا.", "Complete the INSERT with @name in the Name column. SQLite assigns the row ID automatically."],
        starter: "INSERT INTO Registrations (Name) VALUES (____);",
        hint: ["اترك @name كوسيط علشان C# يقدر يمرر أسماء مختلفة.", "Leave @name as a parameter so C# can pass different names."],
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
        task: ["اطبع guest من C# بعد Trim. المعمل هيربط السطر في INSERT ويعرض الصف الجديد.", "Print guest after Trim. The lab binds the output into INSERT and shows the added row."],
        template: "string guest = Console.ReadLine()!;\n{{edit}}",
        hint: ["احتفظ بعلامة الاقتباس لو جزء من الاسم. Trim تشيل المسافات المحيطة فقط.", "Keep an apostrophe if one belongs to the name. Trim removes only surrounding whitespace."],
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
    goal: ["اجمع مبيعات كل منتج في SQL، واعرضها بإجمالي الفرع في C#.", "Group product sales in SQL and print a branch total in C#."],
    sketch: [["عمليات البيع", "Sale rows"], ["SQL يجمع كل منتج", "SQL groups by product"], ["C# يعرض التقرير", "C# prints the report"]],
    fixture: sales,
    steps: [
      {
        id: "plan", kind: "choice", table: "Sales",
        title: ["احسب قيمة عملية واحدة", "Calculate one sale's value"],
        task: ["القاهرة باعت 3 كتب بسعر 50 للكتاب. قيمة السطر كام؟", "Cairo sold 3 books at 50 each. What's the value of that line?"],
        options: [["150", "150"], ["53", "53"]], correct: 0,
        hint: ["قيمة العملية تساوي العدد مضروبًا في سعر الوحدة.", "Multiply the quantity by the unit price."]
      },
      {
        id: "group", kind: "sql", table: "Sales", ordered: true,
        title: ["اجمع قيمة البيع لكل منتج", "Sum each product's sales value"],
        task: ["استبدل الفراغ بتعبير يضرب الكمية في السعر ويجمع الناتج. باقي الاستعلام جهّز تجميع المنتجات في فرع واحد.", "Replace the blank with an expression that sums quantity times price. The rest groups products for one branch."],
        starter: "SELECT Product, ____ AS Revenue\nFROM Sales WHERE Branch = @branch\nGROUP BY Product ORDER BY Product;",
        hint: ["SUM(Quantity * UnitPrice) تجمع قيمة كل سطر في نفس المجموعة.", "SUM(Quantity * UnitPrice) sums each row's value within the group."],
        example: "SELECT Product, SUM(Quantity * UnitPrice) AS Revenue FROM Sales WHERE Branch = @branch GROUP BY Product ORDER BY Product;",
        cases: [
          { params: { "@branch": "Cairo" }, rows: [["Book", 200], ["Pen", 20]] },
          { params: { "@branch": "Alex" }, rows: [["Book", 100], ["Pen", 50]] }
        ]
      },
      {
        id: "lines", kind: "csharp", bridge: { direction: "read", query: "group" },
        title: ["اكتب سطر التقرير لكل منتج", "Print a report line for each product"],
        task: ["في كل دورة، اطبع اسم product وقيمة revenue على شكل Book: 200.", "In each pass, print product and revenue in the form Book: 200."],
        template: readSalesRow + "    {{edit}}\n}",
        hint: ["الحلقة بتاخد صف SQLite واحد في كل دورة.", "Each pass receives one SQLite result row."],
        example: 'Console.WriteLine($"{product}: {revenue}");',
        cases: [
          { params: { "@branch": "Cairo" }, output: "Book: 200\nPen: 20" },
          { params: { "@branch": "Alex" }, output: "Book: 100\nPen: 50" }
        ]
      },
      {
        id: "total", kind: "csharp", bridge: { direction: "read", query: "group" },
        title: ["زوّد إجمالي الفرع", "Add the branch total"],
        task: ["زود grandTotal بقيمة revenue لكل صف. البرنامج هيعرض سطورك السابقة ويطبع الإجمالي تحتها.", "Add each row's revenue to grandTotal. The program then prints the total after the product lines."],
        template: "int grandTotal = 0;\n" + readSalesRow + '    {{lines}}\n    {{edit}}\n}\nConsole.WriteLine($"Total: {grandTotal}");',
        hint: ["ابدأ الإجمالي من صفر مرة واحدة. بعد كده اجمع كل revenue داخل الحلقة.", "Start once at zero, then add every revenue inside the loop."],
        example: "grandTotal += revenue;",
        cases: [
          { params: { "@branch": "Cairo" }, output: "Book: 200\nPen: 20\nTotal: 220" },
          { params: { "@branch": "Alex" }, output: "Book: 100\nPen: 50\nTotal: 150" }
        ]
      }
    ]
  }
];
