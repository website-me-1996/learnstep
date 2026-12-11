import { sameText, shortPractice } from "./practice-exercise.js";
import { library, school } from "./practice-sql-content.js";

const buyers = [[1, "Mariam", "Cairo"], [2, "Ali", "Giza"], [3, "Salma", "Cairo"], [4, "Hana", "Mansoura"]];
const products = [[1, "Pen", "Stationery", 10], [2, "Notebook", "Stationery", 25], [3, "Bag", "Accessories", 70], [4, "Bottle", "Accessories", 40]];
const orders = [
  [1, 1, 1, 3, "2026-12-01", "paid"], [2, 1, 2, 2, "2026-12-02", "paid"], [3, 2, 3, 1, "2026-12-02", "pending"],
  [4, 3, 2, 1, "2026-12-03", "paid"], [5, 2, 1, 4, "2026-12-03", "cancelled"], [6, 3, 4, 2, "2026-12-04", "paid"]
];
const shop = {
  tables: [
    { name: "Customers", columns: ["Id", "Name", "City"], definition: "Id INTEGER PRIMARY KEY, Name TEXT NOT NULL, City TEXT NOT NULL", rows: buyers },
    { name: "Products", columns: ["Id", "Name", "Category", "Price"], definition: "Id INTEGER PRIMARY KEY, Name TEXT NOT NULL, Category TEXT NOT NULL, Price INTEGER NOT NULL", rows: products },
    { name: "Orders", columns: ["Id", "CustomerId", "ProductId", "Quantity", "Placed", "Status"], definition: "Id INTEGER PRIMARY KEY, CustomerId INTEGER REFERENCES Customers(Id), ProductId INTEGER REFERENCES Products(Id), Quantity INTEGER NOT NULL, Placed TEXT NOT NULL, Status TEXT DEFAULT 'pending'", rows: orders }
  ]
};
const office = {
  tables: [
    { name: "Staff", columns: ["Id", "Name", "ManagerId"], definition: "Id INTEGER PRIMARY KEY, Name TEXT NOT NULL, ManagerId INTEGER REFERENCES Staff(Id)", rows: [[1, "Hana", null], [2, "Ali", 1], [3, "Omar", 1], [4, "Nour", 2]] },
    { name: "Rooms", columns: ["Name"], definition: "Name TEXT PRIMARY KEY", rows: [["A"], ["B"]] },
    { name: "Shifts", columns: ["Period"], definition: "Period TEXT PRIMARY KEY", rows: [["AM"], ["PM"]] }
  ]
};
const bookRows = library.tables[0].rows;
const books = { fixture: library, table: "Books" };
const students = { fixture: school, table: "Students" };

const groups = [
  {
    topic: "sql-select", level: "beginner", ...books,
    action: ["اختيار الأعمدة أو ترتيب الصفوف", "Select columns or order rows"],
    contrast: ["تغيير القيم المخزّنة", "Modify stored values"],
    hint: ["اختار الأعمدة اللي محتاج تظهرها واسم الجدول.", "Identify the required output columns and source table."],
    detail: ["الأعمدة بعد SELECT. الجدول بعد FROM. الترتيب قبل LIMIT وOFFSET.", "Columns follow SELECT, the table follows FROM, and ordering precedes LIMIT and OFFSET."],
    drills: [
      ["titles-prices", ["عناوين الكتب وأسعارها", "Book titles and prices"], ["اعرض Title ثم Price لكل كتاب.", "Return Title followed by Price for each book."], "SELECT Title, Price FROM Books;", bookRows.map(([, title, , price]) => [title, price])],
      ["alias-book-title", ["اسم واضح لعمود الناتج", "Name a result column"], ["اعرض Title باسم BookTitle.", "Return Title aliased as BookTitle."], "SELECT Title AS BookTitle FROM Books;", bookRows.map(([, title]) => [title]), { columns: ["BookTitle"] }],
      ["stock-value", ["قيمة النسخ بالمخزون", "Value the copies in stock"], ["اعرض Title ثم قيمة Price × Copies باسم StockValue.", "Return Title and Price times Copies aliased as StockValue."], "SELECT Title, Price * Copies AS StockValue FROM Books;", bookRows.map(([, title, copies, price]) => [title, copies * price]), { columns: ["Title", "StockValue"] }],
      ["distinct-departments", ["معرّفات الأقسام من غير تكرار", "Distinct assigned department IDs"], ["اعرض كل DepartmentId في Students مرة واحدة واستبعد NULL.", "Return each DepartmentId in Students once, excluding NULL."], "SELECT DISTINCT DepartmentId FROM Students WHERE DepartmentId IS NOT NULL;", [[1], [2], [3]], students],
      ["source-label", ["أضف تصنيف ثابت للناتج", "Add a constant to each result"], ["اعرض Title ثم النص 'Library' باسم Source.", "Return Title and the constant 'Library' as Source."], "SELECT Title, 'Library' AS Source FROM Books;", bookRows.map(([, title]) => [title, "Library"]), { columns: ["Title", "Source"] }],
      ["alphabetical-books", ["رتّب أسماء الكتب أبجديًا", "Sort book titles alphabetically"], ["اعرض Title تصاعديًا.", "Return Title in ascending order."], "SELECT Title FROM Books ORDER BY Title;", [["C# Starter"], ["CSS Layout"], ["HTML Basics"], ["JavaScript"], ["SQL Starter"]], { ordered: true }],
      ["sort-two-fields", ["رتّب حسب يوم الطلب ومعرّفه", "Sort orders by day with an ID tie-breaker"], ["اعرض Id وPlaced، الأحدث أولًا، ومع تساوي اليوم ابدأ بأصغر Id.", "Return Id and Placed, newest day first, then lowest Id within a day."], "SELECT Id, Placed FROM Orders ORDER BY Placed DESC, Id;", [6, 4, 5, 2, 3, 1].map(id => [id, orders[id - 1][4]]), { fixture: shop, table: "Orders", ordered: true }],
      ["cheapest-two", ["اختار أرخص كتابين", "Find the two cheapest books"], ["اعرض Title وPrice لأرخص كتابين، الأرخص الأول.", "Return Title and Price for the two cheapest books, cheapest first."], "SELECT Title, Price FROM Books ORDER BY Price LIMIT 2;", [["HTML Basics", 50], ["SQL Starter", 60]], { ordered: true }],
      ["price-page-two", ["صفحة الأسعار التانية", "Fetch the second page of prices"], ["رتّب من الأرخص، سيب أول كتابين، واعرض Title وPrice للكتابين اللي بعدهم.", "Sort by price, skip the first two and return Title and Price for the next two."], "SELECT Title, Price FROM Books ORDER BY Price LIMIT 2 OFFSET 2;", [["CSS Layout", 70], ["C# Starter", 80]], { ordered: true }]
    ]
  },
  {
    topic: "sql-filter", level: "beginner", ...books,
    action: ["اختيار الصفوف اللي تنطبق عليها الشروط", "Keep the rows that satisfy a condition"],
    contrast: ["ترتيب كل الصفوف بدون استبعاد", "Sort all rows without filtering"],
    hint: ["WHERE بيختبر كل صف قبل ما يظهر.", "WHERE tests each row before it appears."],
    detail: ["القيمة النصية بين اقتباسين. افحص القيمة المفقودة بـ IS NULL.", "Quote text values. Check missing values with IS NULL."],
    drills: [
      ["sold-out", ["الكتب اللي خلصت", "Find sold-out books"], ["اعرض Title للكتب اللي Copies عندها صفر.", "Return Title for books with zero copies."], "SELECT Title FROM Books WHERE Copies = 0;", [["JavaScript"]], { columns: ["Title"], variant: { setup: "UPDATE Books SET Copies = 0 WHERE Id = 1;", rows: [["HTML Basics"], ["JavaScript"]] } }],
      ["below-budget", ["كتب تحت الميزانية", "Find books under budget"], ["اعرض Title وPrice للأسعار الأقل من 70.", "Return Title and Price for books below 70."], "SELECT Title, Price FROM Books WHERE Price < 70;", [["HTML Basics", 50], ["SQL Starter", 60]]],
      ["allowed-prices", ["سعر من مجموعة قيم", "Match a set of prices"], ["باستخدام IN اعرض Title للأسعار 50 أو 80.", "Use IN to return Title at prices 50 or 80."], "SELECT Title FROM Books WHERE Price IN (50, 80);", [["HTML Basics"], ["C# Starter"]]],
      ["inclusive-range", ["نطاق بيشمل الحدّين", "Filter an inclusive range"], ["اعرض Title للأسعار من 60 إلى 80 شاملًا الطرفين.", "Return Title for prices between 60 and 80 inclusive."], "SELECT Title FROM Books WHERE Price BETWEEN 60 AND 80;", [["CSS Layout"], ["SQL Starter"], ["C# Starter"]]],
      ["available-and-cheap", ["كتاب متاح وفي حدود السعر", "Find available books within budget"], ["اعرض Title لو Copies أكبر من 0 والسعر 60 أو أقل.", "Return Title when Copies is positive and price is at most 60."], "SELECT Title FROM Books WHERE Copies > 0 AND Price <= 60;", [["HTML Basics"], ["SQL Starter"]]],
      ["low-stock-or-price", ["مخزون قليل أو سعر قليل", "Find low stock or low prices"], ["اعرض Title لو Copies أقل من 2 أو Price أقل من 60.", "Return Title if Copies < 2 or Price < 60."], "SELECT Title FROM Books WHERE Copies < 2 OR Price < 60;", [["HTML Basics"], ["JavaScript"], ["C# Starter"]]],
      ["exclude-cancelled", ["اعرض الطلبات باستثناء الملغية", "Exclude cancelled orders"], ["اعرض Id للطلبات غير cancelled.", "Return Id for orders with a status other than cancelled."], "SELECT Id FROM Orders WHERE Status <> 'cancelled';", [[1], [2], [3], [4], [6]], { fixture: shop, table: "Orders" }],
      ["title-prefix", ["ابحث ببداية الاسم", "Search for a title prefix"], ["اعرض Title للكتب اللي بتبدأ بحرف C.", "Return Title for books beginning with C."], "SELECT Title FROM Books WHERE Title LIKE 'C%';", [["CSS Layout"], ["C# Starter"]]],
      ["null-department", ["طلاب لسه بدون قسم", "Find students with no department"], ["اعرض Name للطلاب اللي DepartmentId عندهم NULL.", "Return Name for students whose DepartmentId is NULL."], "SELECT Name FROM Students WHERE DepartmentId IS NULL;", [["Salma"]], students]
    ]
  },
  {
    topic: "sql-summary", level: "intermediate", fixture: shop, table: "Orders",
    action: ["تلخيص الصفوف في عدد أو قيمة", "Summarize rows into an aggregate"],
    contrast: ["عرض كل صف بكل أعمدته", "Show each individual row in full"],
    hint: ["حدّد التجميع المطلوب، زي COUNT أو SUM أو AVG.", "Identify the aggregate, such as COUNT, SUM, or AVG."],
    detail: ["WHERE يحدد الصفوف قبل التجميع. HAVING يختبر المجموعات.", "WHERE filters rows before grouping, while HAVING tests the grouped results."],
    drills: [
      ["count-orders", ["عدّ صفوف الطلبات", "Count order rows"], ["هات عدد صفوف Orders في خلية واحدة.", "Return the total order count in one cell."], "SELECT COUNT(*) FROM Orders;", [[6]]],
      ["sum-paid", ["إجمالي الكميات المدفوعة", "Sum the quantities of paid orders"], ["اجمع Quantity للطلبات paid فقط.", "Sum Quantity only for paid orders."], "SELECT SUM(Quantity) FROM Orders WHERE Status = 'paid';", [[8]]],
      ["average-product", ["متوسط سعر المنتج", "Calculate the average product price"], ["هات متوسط Price في Products.", "Find the average Price from Products."], "SELECT AVG(Price) FROM Products;", [[36.25]], { table: "Products" }],
      ["minimum-price", ["أقل سعر موجود", "Find the minimum price"], ["رجّع أقل Price في Products.", "Return the lowest Price in Products."], "SELECT MIN(Price) FROM Products;", [[10]], { table: "Products" }],
      ["maximum-paid", ["أكبر كمية مدفوعة", "Find the largest paid order quantity"], ["هات أكبر Quantity من الطلبات المدفوعة.", "Return the largest Quantity among paid orders."], "SELECT MAX(Quantity) FROM Orders WHERE Status = 'paid';", [[3]]],
      ["price-range", ["الفرق بين أعلى وأقل سعر", "Find the price range"], ["ارجع أعلى Price ناقص أقل Price.", "Return the highest Price minus the lowest Price."], "SELECT MAX(Price) - MIN(Price) FROM Products;", [[60]], { table: "Products" }],
      ["count-status", ["عدد الطلبات لكل حالة", "Count orders by status"], ["اعرض Status وعدد الصفوف في كل حالة.", "Return Status and the row count per status."], "SELECT Status, COUNT(*) FROM Orders GROUP BY Status;", [["paid", 4], ["pending", 1], ["cancelled", 1]]],
      ["repeat-buyers", ["عملاء دفعوا في طلبين أو أكتر", "Find repeat paying customers"], ["اعرض CustomerId وعدد الطلبات المدفوعة للعملاء اللي دفعوا في طلبين على الأقل.", "Return CustomerId and paid-order count for customers with at least two paid orders."], "SELECT CustomerId, COUNT(*) FROM Orders WHERE Status = 'paid' GROUP BY CustomerId HAVING COUNT(*) >= 2;", [[1, 2], [3, 2]]],
      ["two-counts", ["الطلبات كلها والمدفوعة جنب بعض", "Return total and paid counts together"], ["اعرض إجمالي العدد ثم عدد الطلبات المدفوعة باستخدام CASE.", "Return the total count followed by the paid count, using CASE."], "SELECT COUNT(*), SUM(CASE WHEN Status = 'paid' THEN 1 ELSE 0 END) FROM Orders;", [[6, 4]]]
    ]
  },
  {
    topic: "sql-relations", level: "intermediate", fixture: shop, table: "Orders",
    action: ["مطابقة مفاتيح السجلات", "Match related record keys"],
    contrast: ["المطابقة حسب ترتيب الصفوف في كل جدول", "Match rows by their positions in the tables"],
    hint: ["دوّر على المعرّف اللي بيشاور على صف في جدول تاني.", "Find the ID that points to a related row."],
    detail: ["ON يحدد المطابقة. LEFT JOIN يحتفظ بكل صفوف الجدول الأول.", "ON specifies the match. LEFT JOIN keeps every row of the first table."],
    drills: [
      ["join-product-name", ["اسم المنتج جنب رقم الطلب", "Show a product name beside each order"], ["اعرض Orders.Id وProducts.Name بمطابقة ProductId مع Products.Id.", "Return Orders.Id and Products.Name by matching ProductId to Products.Id."], "SELECT o.Id, p.Name FROM Orders o JOIN Products p ON o.ProductId = p.Id;", [[1, "Pen"], [2, "Notebook"], [3, "Bag"], [4, "Notebook"], [5, "Pen"], [6, "Bottle"]]],
      ["join-paid-customer", ["أسماء أصحاب الطلبات المدفوعة", "Name the buyers of paid orders"], ["اعرض رقم الطلب واسم العميل للطلبات المدفوعة.", "Return order ID and customer name for paid orders."], "SELECT o.Id, c.Name FROM Orders o JOIN Customers c ON o.CustomerId = c.Id WHERE o.Status = 'paid';", [[1, "Mariam"], [2, "Mariam"], [4, "Salma"], [6, "Salma"]]],
      ["left-join-missing", ["عملاء بدون طلبات", "Find customers with no orders"], ["اعرض أسماء العملاء اللي مالهمش طلبات باستخدام LEFT JOIN وفحص NULL.", "Return customers without orders using LEFT JOIN and a NULL check."], "SELECT c.Name FROM Customers c LEFT JOIN Orders o ON o.CustomerId = c.Id WHERE o.Id IS NULL;", [["Hana"]], { table: "Customers" }],
      ["left-join-count", ["عدّ الطلبات بما فيها الصفر", "Count orders per customer, including zero"], ["اعرض اسم كل عميل وعدد طلباته، واللي مالوش طلبات يظهر بصفر.", "Return each customer name and order count, including zero."], "SELECT c.Name, COUNT(o.Id) FROM Customers c LEFT JOIN Orders o ON o.CustomerId = c.Id GROUP BY c.Id;", [["Mariam", 2], ["Ali", 2], ["Salma", 2], ["Hana", 0]], { table: "Customers" }],
      ["cross-join", ["كل تركيبات الغرف والفترات", "Combine rooms and shifts"], ["اعرض اسم الغرفة والفترة لكل زوج ممكن باستخدام CROSS JOIN.", "Use CROSS JOIN to produce every room name and period pair."], "SELECT r.Name, s.Period FROM Rooms r CROSS JOIN Shifts s;", [["A", "AM"], ["A", "PM"], ["B", "AM"], ["B", "PM"]], { fixture: office, table: "Rooms" }],
      ["self-join", ["كل موظف جنب مديره", "List each employee with their manager"], ["اعرض اسم الموظف واسم مديره من Staff. استبعد اللي مالوش مدير.", "Self-join Staff to return employee and manager names, excluding rows with no manager."], "SELECT e.Name, m.Name FROM Staff e JOIN Staff m ON e.ManagerId = m.Id;", [["Ali", "Hana"], ["Omar", "Hana"], ["Nour", "Ali"]], { fixture: office, table: "Staff" }],
      ["exists-paid", ["عميل دفع مرة على الأقل", "Find customers with at least one paid order"], ["اعرض اسم كل عميل له طلب مدفوع باستخدام EXISTS.", "Return each customer name with a paid order using EXISTS."], "SELECT c.Name FROM Customers c WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerId = c.Id AND o.Status = 'paid');", [["Mariam"], ["Salma"]], { table: "Customers" }],
      ["not-exists-paid", ["منتج ملوش طلبات مدفوعة", "Find products without paid orders"], ["اعرض اسم المنتج لو مفيش طلب مدفوع مرتبط به باستخدام NOT EXISTS.", "Return product names that have no paid order using NOT EXISTS."], "SELECT p.Name FROM Products p WHERE NOT EXISTS (SELECT 1 FROM Orders o WHERE o.ProductId = p.Id AND o.Status = 'paid');", [["Bag"]], { table: "Products" }],
      ["three-way-join", ["ضم تفاصيل عملية شراء", "Build a purchase detail from three tables"], ["اعرض اسم العميل، اسم المنتج والكمية للطلب 4.", "Return customer name, product name and quantity for order 4."], "SELECT c.Name, p.Name, o.Quantity FROM Orders o JOIN Customers c ON c.Id = o.CustomerId JOIN Products p ON p.Id = o.ProductId WHERE o.Id = 4;", [["Salma", "Notebook", 1]]]
    ]
  },
  {
    topic: "sql-analysis", level: "advanced", fixture: shop, table: "Orders",
    action: ["تنظيم المدخلات وحساب نتيجة تحليلية", "Organize inputs and compute an analytic result"],
    contrast: ["حذف السجلات قبل معرفة النتيجة", "Delete records before computing the result"],
    hint: ["حدّد هل النتيجة تخص كل صف أو مجموعة أو الجدول كله.", "Decide whether the result belongs to a row, group, or entire table."],
    detail: ["WITH يسمّي نتيجة وسيطة. OVER يحدد نافذة حساب من غير دمج الصفوف.", "WITH names intermediate results. OVER defines a calculation window without merging rows."],
    drills: [
      ["above-average", ["سعر أعلى من المتوسط", "Find products above the average price"], ["اعرض Name للمنتجات اللي Price أكبر من متوسط الجدول.", "Return Name for products whose Price exceeds the table average."], "SELECT Name FROM Products WHERE Price > (SELECT AVG(Price) FROM Products);", [["Bag"], ["Bottle"]], { table: "Products" }],
      ["paid-orders-cte", ["سمّي مجموعة قبل تلخيصها", "Name a set before summarizing it"], ["استخدم CTE اسمها Paid للطلبات المدفوعة ثم اجمع Quantity منها.", "Use a Paid CTE for paid orders, then sum Quantity from it."], "WITH Paid AS (SELECT Quantity FROM Orders WHERE Status = 'paid') SELECT SUM(Quantity) FROM Paid;", [[8]]],
      ["union-cities", ["ادمج مدن من غير تكرار", "Combine cities without duplicates"], ["ادمج City من Customers مع القيمة Alexandria باستخدام UNION.", "Use UNION to combine customer cities with Alexandria."], "SELECT City FROM Customers UNION SELECT 'Alexandria';", [["Alexandria"], ["Cairo"], ["Giza"], ["Mansoura"]], { table: "Customers" }],
      ["intersect-cities", ["المدن المشتركة بين مجموعتين", "Find cities shared by two groups"], ["هات المدن المشتركة بين العملاء 1 و2 وبين العملاء 3 و4 باستخدام INTERSECT.", "Use INTERSECT to find the cities shared by customers 1–2 and customers 3–4."], "SELECT City FROM Customers WHERE Id <= 2 INTERSECT SELECT City FROM Customers WHERE Id > 2;", [["Cairo"]], { table: "Customers" }],
      ["running-sum", ["مجموع تراكمي للكمية", "Calculate a running quantity total"], ["اعرض Id ومجموع Quantity لحد الصف ده بترتيب Id.", "Return Id and the running sum of Quantity ordered by Id."], "SELECT Id, SUM(Quantity) OVER (ORDER BY Id ROWS UNBOUNDED PRECEDING) FROM Orders ORDER BY Id;", [[1, 3], [2, 5], [3, 6], [4, 7], [5, 11], [6, 13]], { ordered: true }],
      ["customer-row-number", ["رقّم طلبات كل عميل جوّه مجموعته", "Number each customer’s orders"], ["اعرض Id ورقم الصف لكل CustomerId مرتّبًا بمعرّف الطلب في ROW_NUMBER.", "Return Id and ROW_NUMBER by CustomerId, ordered by order ID in the window."], "SELECT Id, ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY Id) FROM Orders;", [[1, 1], [2, 2], [3, 1], [4, 1], [5, 2], [6, 2]]],
      ["previous-order", ["قارن بالطلب اللي قبله", "Read the previous order’s quantity"], ["اعرض Id وQuantity للصف السابق حسب Id باستخدام LAG.", "Use LAG to return Id and the preceding Quantity by Id."], "SELECT Id, LAG(Quantity) OVER (ORDER BY Id) FROM Orders;", [[1, null], [2, 3], [3, 2], [4, 1], [5, 1], [6, 4]]],
      ["category-rank", ["رتّب الأسعار جوّه كل فئة", "Rank prices within their categories"], ["اعرض Name ورتبة Price تنازليًا جوّه فئته باستخدام DENSE_RANK.", "Return the name and descending price rank within each category using DENSE_RANK."], "SELECT Name, DENSE_RANK() OVER (PARTITION BY Category ORDER BY Price DESC) FROM Products;", [["Pen", 2], ["Notebook", 1], ["Bag", 1], ["Bottle", 2]], { table: "Products" }],
      ["category-leaders", ["أعلى سعر لكل فئة مع التعادل", "Find highest-priced products per category"], ["اعرض Category وName للمنتجات اللي مساوية لأعلى سعر في فئتها.", "Return Category and Name for products at their category’s maximum price, including ties."], "SELECT p.Category, p.Name FROM Products p WHERE p.Price = (SELECT MAX(q.Price) FROM Products q WHERE q.Category = p.Category);", [["Stationery", "Notebook"], ["Accessories", "Bag"]], { table: "Products" }]
    ]
  },
  {
    topic: "sql-schema", level: "advanced", fixture: shop, table: "Products",
    action: ["تعريف جزء من هيكل قاعدة البيانات", "Define a database schema object"],
    contrast: ["تغيير قيمة في صف معين", "Change a data value in one row"],
    hint: ["حدّد نوع التغيير والاسم المطلوب، ثم ابدأ بـ CREATE أو ALTER.", "Identify the object and start the statement with CREATE or ALTER."],
    detail: ["اكتب اسم العمود ونوعه، ثم القيد المطلوب عليه.", "Write the column name and type, followed by its constraint."],
    drills: [
      ["category-table", ["جدول فئات بمفتاح أساسي", "Create a category table with a primary key"], ["أنشئ Categories بعمود Id INTEGER كمفتاح أساسي وعمود Name TEXT.", "Create Categories with Id INTEGER PRIMARY KEY and Name TEXT."], "CREATE TABLE Categories(Id INTEGER PRIMARY KEY, Name TEXT);", [["Id", "INTEGER", 1], ["Name", "TEXT", 0]], { verify: "SELECT name, type, pk FROM pragma_table_info('Categories') ORDER BY cid;", ordered: true }],
      ["required-name", ["خانة اسم لازم تتملي", "Require a vendor name"], ["أنشئ Vendors بعمود Name TEXT NOT NULL.", "Create Vendors with Name TEXT NOT NULL."], "CREATE TABLE Vendors(Name TEXT NOT NULL);", [["Name", 1]], { verify: 'SELECT name, "notnull" FROM pragma_table_info(\'Vendors\');' }],
      ["default-shipment", ["حالة افتراضية للشحنة", "Set a default shipment status"], ["أنشئ Shipments بعمود Status TEXT وقيمة افتراضية pending.", "Create Shipments with Status TEXT defaulting to pending."], "CREATE TABLE Shipments(Status TEXT DEFAULT 'pending');", [["Status", "'pending'"]], { verify: "SELECT name, dflt_value FROM pragma_table_info('Shipments');" }],
      ["unique-coupon", ["رمز كوبون فريد", "Require unique coupon codes"], ["أنشئ Coupons بعمود Code TEXT UNIQUE.", "Create Coupons with a unique Code TEXT column."], "CREATE TABLE Coupons(Code TEXT UNIQUE);", [["Code"]], { verify: 'SELECT i.name FROM pragma_index_list(\'Coupons\') l, pragma_index_info(l.name) i WHERE l."unique" = 1;' }],
      ["review-reference", ["مرجع للتقييم على منتج موجود", "Link a review to an existing product"], ["أنشئ Reviews بعمود ProductId INTEGER يشير إلى Products(Id).", "Create Reviews with ProductId INTEGER referencing Products(Id)."], "CREATE TABLE Reviews(ProductId INTEGER REFERENCES Products(Id));", [["Products", "ProductId", "Id"]], { verify: 'SELECT "table", "from", "to" FROM pragma_foreign_key_list(\'Reviews\');' }],
      ["composite-pk", ["مفتاح أساسي من عمودين", "Create a two-column primary key"], ["أنشئ ListItems بعمودي ListId وProductId INTEGER. خلّي المفتاح الأساسي مكوّن منهم بالترتيب ده.", "Create ListItems with integer ListId and ProductId and a composite primary key in that order."], "CREATE TABLE ListItems(ListId INTEGER, ProductId INTEGER, PRIMARY KEY (ListId, ProductId));", [["ListId", 1], ["ProductId", 2]], { verify: "SELECT name, pk FROM pragma_table_info('ListItems') ORDER BY pk;", ordered: true }],
      ["price-index", ["فهرس على حقل السعر", "Index the price field"], ["أنشئ PriceLookup على Products(Price).", "Create an index named PriceLookup on Products(Price)."], "CREATE INDEX PriceLookup ON Products(Price);", [["Price"]], { verify: "SELECT name FROM pragma_index_info('PriceLookup');" }],
      ["paid-view", ["View لأرقام الطلبات المدفوعة", "Make a view of paid order IDs"], ["أنشئ View اسمها PaidOrderIds تعرض Id للطلبات المدفوعة.", "Create a view called PaidOrderIds showing the Id of each paid order."], "CREATE VIEW PaidOrderIds AS SELECT Id FROM Orders WHERE Status = 'paid';", [[1], [2], [4], [6]], { verify: "SELECT Id FROM PaidOrderIds;" }],
      ["add-visibility", ["عمود يحدد ظهور المنتجات", "Add product visibility"], ["أضف لجدول Products عمود Visible INTEGER افتراضيه 1.", "Add Visible INTEGER DEFAULT 1 to Products."], "ALTER TABLE Products ADD COLUMN Visible INTEGER DEFAULT 1;", [[1], [1], [1], [1]], { verify: "SELECT Visible FROM Products;" }]
    ]
  },
  {
    topic: "sql-write", level: "intermediate", fixture: shop, table: "Orders",
    action: ["تغيير الصفوف المطلوبة", "Change the requested rows"],
    contrast: ["عرض البيانات الحالية فقط", "Read the existing data"],
    hint: ["حدّد الصفوف المتأثّرة والقيمة الجديدة قبل التنفيذ.", "Identify the affected rows and new value before executing."],
    detail: ["WHERE يحدّد صفوف UPDATE وDELETE. INSERT يطابق القيم مع ترتيب الأعمدة.", "WHERE targets UPDATE and DELETE rows. INSERT matches values to column order."],
    drills: [
      ["add-customer", ["سجّل عميل جديد", "Insert a new customer"], ["ضيف العميل 5 باسم Noor في Cairo إلى Customers.", "Insert customer 5 named Noor from Cairo into Customers."], "INSERT INTO Customers(Id, Name, City) VALUES (5, 'Noor', 'Cairo');", [...buyers, [5, "Noor", "Cairo"]], { table: "Customers", verify: "SELECT Id, Name, City FROM Customers;" }],
      ["set-price", ["عدّل سعر منتج واحد", "Change the price of one product"], ["غيّر Price للمنتج 2 إلى 30.", "Set the price of product 2 to 30."], "UPDATE Products SET Price = 30 WHERE Id = 2;", [[1, 10], [2, 30], [3, 70], [4, 40]], { table: "Products", verify: "SELECT Id, Price FROM Products;" }],
      ["remove-cancelled", ["امسح الطلبات الملغية", "Delete cancelled orders"], ["احذف الطلبات اللي Status فيها cancelled.", "Delete orders whose status is cancelled."], "DELETE FROM Orders WHERE Status = 'cancelled';", [[1], [2], [3], [4], [6]], { verify: "SELECT Id FROM Orders;" }],
      ["default-order-status", ["أضف طلب بالحالة الافتراضية", "Insert an order with the default status"], ["ضيف طلب 7 للعميل 4 والمنتج 2 بكمية 3 وتاريخ 2026-12-05. سيب حالة الطلب افتراضية.", "Insert order 7 for customer 4 and product 2, quantity 3, dated 2026-12-05. Use the default status."], "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed) VALUES (7, 4, 2, 3, '2026-12-05');", [[7, 4, 2, 3, "2026-12-05", "pending"]], { verify: "SELECT * FROM Orders WHERE Id = 7;" }],
      ["raise-category-price", ["زوّد السعر لفئة واحدة", "Increase prices in one category"], ["زوّد أسعار Stationery بمقدار 5.", "Increase Stationery prices by 5."], "UPDATE Products SET Price = Price + 5 WHERE Category = 'Stationery';", [[1, 15], [2, 30], [3, 70], [4, 40]], { table: "Products", verify: "SELECT Id, Price FROM Products;" }],
      ["update-using-case", ["عدّل الكمية حسب الحالة", "Update quantities conditionally"], ["استخدم CASE لصفر كمية الطلب الملغي، وسيب الكميات التانية زي ما هي.", "Use CASE to set cancelled quantities to zero while preserving other quantities."], "UPDATE Orders SET Quantity = CASE WHEN Status = 'cancelled' THEN 0 ELSE Quantity END;", [[1, 3], [2, 2], [3, 1], [4, 1], [5, 0], [6, 2]], { verify: "SELECT Id, Quantity FROM Orders;" }],
      ["archive-paid", ["انسخ المعرّفات المدفوعة للأرشيف", "Copy paid order IDs to an archive"], ["انسخ Id للطلبات المدفوعة إلى جدول Archive(OrderId) الجاهز.", "Copy paid order IDs into the prepared Archive(OrderId) table."], "INSERT INTO Archive(OrderId) SELECT Id FROM Orders WHERE Status = 'paid';", [[1], [2], [4], [6]], { setup: "CREATE TABLE Archive(OrderId INTEGER PRIMARY KEY);", verify: "SELECT OrderId FROM Archive;" }],
      ["upsert-city", ["حدّث المدينة لو العميل موجود", "Update the city on an ID conflict"], ["أدخل العميل 2 باسم Ali في Cairo. لو Id موجود استخدم ON CONFLICT لتعديل City.", "Insert customer 2, Ali from Cairo. Use ON CONFLICT to update City for an existing Id."], "INSERT INTO Customers VALUES (2, 'Ali', 'Cairo') ON CONFLICT(Id) DO UPDATE SET City = excluded.City;", [[1, "Cairo"], [2, "Cairo"], [3, "Cairo"], [4, "Mansoura"]], { table: "Customers", verify: "SELECT Id, City FROM Customers;" }],
      ["fill-department", ["املأ الأقسام المفقودة", "Fill missing departments"], ["ضَع 3 في DepartmentId للطلاب اللي لسه من غير قسم.", "Set DepartmentId to 3 for students with a missing department."], "UPDATE Students SET DepartmentId = 3 WHERE DepartmentId IS NULL;", [[1, 1], [2, 2], [3, 1], [4, 3], [5, 2], [6, 3]], { ...students, verify: "SELECT Id, DepartmentId FROM Students;" }]
    ]
  }
];

function createLab(group, [id, title, goal, example, rows, options = {}]) {
  const { fixture = group.fixture, table = group.table, ordered, verify, setup, columns, variant } = options;
  const cases = [{ rows, setup, columns }];
  if (variant) cases.push({ ...variant, columns });
  const lab = shortPractice({
    id: "sql-" + id, topic: group.topic, level: group.level, title, goal, fixture,
    sketch: [sameText(table), group.action],
    plan: [
      ["إيه العملية اللي هتبدأ بها؟", "Which operation will you start with?"],
      group.action, group.contrast
    ],
    step: { kind: "sql", table, hint: group.hint, detailHint: group.detail, example, cases, verify, ordered },
    review: [
      ["كام صف في أول نتيجة اتحقّقت؟", "How many rows were in the first verified result?"],
      sameText(rows.length), sameText(rows.length + 1)
    ]
  });
  lab.steps[0].table = table;
  return lab;
}

export const expandedSqlLabs = groups.flatMap(group => group.drills.map(drill => createLab(group, drill)));
