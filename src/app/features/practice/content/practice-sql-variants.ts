// @ts-nocheck — Verbatim practice content migrated from root.
// Verified second-case SQLite datasets preventing hardcoded-literal passes on pure SQL drills.
export const sqlPracticeVariants = {
  "student-filter/columns": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        "Mariam",
        84
      ],
      [
        "Ali",
        91
      ],
      [
        "Nour",
        72
      ],
      [
        "Salma",
        67
      ],
      [
        "Omar",
        81
      ],
      [
        "Hana",
        80
      ],
      [
        "Youssef",
        95
      ],
      [
        "Lina",
        60
      ]
    ]
  },
  "student-filter/filter": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60), (9, 'BoundaryBelow', NULL, 79);",
    "rows": [
      [
        "Mariam",
        84
      ],
      [
        "Ali",
        91
      ],
      [
        "Omar",
        81
      ],
      [
        "Hana",
        80
      ],
      [
        "Youssef",
        95
      ]
    ]
  },
  "student-filter/order": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60), (9, 'BoundaryBelow', NULL, 79);",
    "rows": [
      [
        "Youssef",
        95
      ],
      [
        "Ali",
        91
      ],
      [
        "Mariam",
        84
      ],
      [
        "Omar",
        81
      ],
      [
        "Hana",
        80
      ]
    ]
  },
  "book-search/prefix": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'CSS Grid', 2, 75);",
    "rows": [
      [
        "CSS Layout",
        70
      ],
      [
        "CSS Grid",
        75
      ]
    ]
  },
  "book-search/budget": {
    "setup": "UPDATE Books SET Price = 80, Copies = 0 WHERE Id = 1;",
    "rows": [
      [
        "HTML Basics",
        80
      ],
      [
        "CSS Layout",
        70
      ],
      [
        "SQL Starter",
        60
      ],
      [
        "C# Starter",
        80
      ]
    ]
  },
  "book-search/cheap-first": {
    "setup": "UPDATE Books SET Price = 80, Copies = 0 WHERE Id = 1;",
    "rows": [
      [
        "SQL Starter",
        60
      ],
      [
        "CSS Layout",
        70
      ],
      [
        "HTML Basics",
        80
      ],
      [
        "C# Starter",
        80
      ]
    ]
  },
  "sql-titles-prices/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "HTML Basics",
        50
      ],
      [
        "CSS Layout",
        70
      ],
      [
        "JavaScript",
        90
      ],
      [
        "SQL Starter",
        60
      ],
      [
        "C# Starter",
        80
      ],
      [
        "C++ Core",
        55
      ]
    ]
  },
  "sql-alias-book-title/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "HTML Basics"
      ],
      [
        "CSS Layout"
      ],
      [
        "JavaScript"
      ],
      [
        "SQL Starter"
      ],
      [
        "C# Starter"
      ],
      [
        "C++ Core"
      ]
    ]
  },
  "sql-stock-value/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "HTML Basics",
        100
      ],
      [
        "CSS Layout",
        210
      ],
      [
        "JavaScript",
        0
      ],
      [
        "SQL Starter",
        240
      ],
      [
        "C# Starter",
        80
      ],
      [
        "C++ Core",
        0
      ]
    ]
  },
  "sql-distinct-departments/apply": {
    "setup": "INSERT INTO Departments(Id, DepartmentName) VALUES (4, 'Mobile'); INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 4, 90);",
    "rows": [
      [
        1
      ],
      [
        2
      ],
      [
        3
      ],
      [
        4
      ]
    ]
  },
  "sql-source-label/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "HTML Basics",
        "Library"
      ],
      [
        "CSS Layout",
        "Library"
      ],
      [
        "JavaScript",
        "Library"
      ],
      [
        "SQL Starter",
        "Library"
      ],
      [
        "C# Starter",
        "Library"
      ],
      [
        "C++ Core",
        "Library"
      ]
    ]
  },
  "sql-alphabetical-books/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "C# Starter"
      ],
      [
        "C++ Core"
      ],
      [
        "CSS Layout"
      ],
      [
        "HTML Basics"
      ],
      [
        "JavaScript"
      ],
      [
        "SQL Starter"
      ]
    ]
  },
  "sql-sort-two-fields/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        8,
        "2026-12-06"
      ],
      [
        7,
        "2026-12-05"
      ],
      [
        6,
        "2026-12-04"
      ],
      [
        4,
        "2026-12-03"
      ],
      [
        5,
        "2026-12-03"
      ],
      [
        2,
        "2026-12-02"
      ],
      [
        3,
        "2026-12-02"
      ],
      [
        1,
        "2026-12-01"
      ]
    ]
  },
  "sql-cheapest-two/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "HTML Basics",
        50
      ],
      [
        "C++ Core",
        55
      ]
    ]
  },
  "sql-price-page-two/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "SQL Starter",
        60
      ],
      [
        "CSS Layout",
        70
      ]
    ]
  },
  "sql-below-budget/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "HTML Basics",
        50
      ],
      [
        "SQL Starter",
        60
      ],
      [
        "C++ Core",
        55
      ]
    ]
  },
  "sql-allowed-prices/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'Go Basics', 1, 80);",
    "rows": [
      [
        "HTML Basics"
      ],
      [
        "C# Starter"
      ],
      [
        "Go Basics"
      ]
    ]
  },
  "sql-inclusive-range/apply": {
    "setup": "UPDATE Books SET Price = 80, Copies = 0 WHERE Id = 1;",
    "rows": [
      [
        "HTML Basics"
      ],
      [
        "CSS Layout"
      ],
      [
        "SQL Starter"
      ],
      [
        "C# Starter"
      ]
    ]
  },
  "sql-available-and-cheap/apply": {
    "setup": "UPDATE Books SET Price = 80, Copies = 0 WHERE Id = 1;",
    "rows": [
      [
        "SQL Starter"
      ]
    ]
  },
  "sql-low-stock-or-price/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "HTML Basics"
      ],
      [
        "JavaScript"
      ],
      [
        "C# Starter"
      ],
      [
        "C++ Core"
      ]
    ]
  },
  "sql-exclude-cancelled/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1
      ],
      [
        2
      ],
      [
        3
      ],
      [
        4
      ],
      [
        6
      ],
      [
        7
      ]
    ]
  },
  "sql-title-prefix/apply": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        "CSS Layout"
      ],
      [
        "C# Starter"
      ],
      [
        "C++ Core"
      ]
    ]
  },
  "sql-null-department/apply": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        "Salma"
      ],
      [
        "Lina"
      ]
    ]
  },
  "student-departments/join": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        "Mariam",
        "Web"
      ],
      [
        "Ali",
        "Data"
      ],
      [
        "Nour",
        "Web"
      ],
      [
        "Omar",
        "Data"
      ],
      [
        "Hana",
        "Design"
      ],
      [
        "Youssef",
        "Design"
      ]
    ]
  },
  "student-departments/one-department": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 1, 88);",
    "rows": [
      [
        "Mariam",
        "Web"
      ],
      [
        "Nour",
        "Web"
      ],
      [
        "Youssef",
        "Web"
      ]
    ]
  },
  "unassigned-students/left": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        "Mariam",
        "Web"
      ],
      [
        "Ali",
        "Data"
      ],
      [
        "Nour",
        "Web"
      ],
      [
        "Salma",
        null
      ],
      [
        "Omar",
        "Data"
      ],
      [
        "Hana",
        "Design"
      ],
      [
        "Youssef",
        "Design"
      ],
      [
        "Lina",
        null
      ]
    ]
  },
  "unassigned-students/missing": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        "Salma",
        null
      ],
      [
        "Lina",
        null
      ]
    ]
  },
  "department-count/group": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        1,
        2
      ],
      [
        2,
        2
      ],
      [
        3,
        2
      ]
    ]
  },
  "department-count/having": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        1,
        2
      ],
      [
        2,
        2
      ],
      [
        3,
        2
      ]
    ]
  },
  "stock-update/update": {
    "setup": "INSERT INTO Books(Id, Title, Copies, Price) VALUES (6, 'C++ Core', 0, 55);",
    "rows": [
      [
        1,
        "HTML Basics",
        2
      ],
      [
        2,
        "CSS Layout",
        2
      ],
      [
        3,
        "JavaScript",
        0
      ],
      [
        4,
        "SQL Starter",
        4
      ],
      [
        5,
        "C# Starter",
        1
      ],
      [
        6,
        "C++ Core",
        0
      ]
    ]
  },
  "stock-update/delete": {
    "setup": "UPDATE Books SET Price = 80, Copies = 0 WHERE Id = 1;",
    "rows": [
      [
        2,
        "CSS Layout",
        2
      ],
      [
        4,
        "SQL Starter",
        4
      ],
      [
        5,
        "C# Starter",
        1
      ]
    ]
  },
  "sql-count-orders/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        8
      ]
    ]
  },
  "sql-sum-paid/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        10
      ]
    ]
  },
  "sql-average-product/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        47
      ]
    ]
  },
  "sql-minimum-price/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Eraser', 'Stationery', 5);",
    "rows": [
      [
        5
      ]
    ]
  },
  "sql-maximum-paid/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 9, '2026-12-05', 'paid');",
    "rows": [
      [
        9
      ]
    ]
  },
  "sql-price-range/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        80
      ]
    ]
  },
  "sql-count-status/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        "cancelled",
        2
      ],
      [
        "paid",
        5
      ],
      [
        "pending",
        1
      ]
    ]
  },
  "sql-repeat-buyers/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 2, 1, 1, '2026-12-05', 'paid'), (8, 2, 2, 1, '2026-12-06', 'paid');",
    "rows": [
      [
        1,
        2
      ],
      [
        2,
        2
      ],
      [
        3,
        2
      ]
    ]
  },
  "sql-two-counts/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        8,
        5
      ]
    ]
  },
  "sql-join-product-name/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1,
        "Pen"
      ],
      [
        2,
        "Notebook"
      ],
      [
        3,
        "Bag"
      ],
      [
        4,
        "Notebook"
      ],
      [
        5,
        "Pen"
      ],
      [
        6,
        "Bottle"
      ],
      [
        7,
        "Bag"
      ],
      [
        8,
        "Pen"
      ]
    ]
  },
  "sql-join-paid-customer/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1,
        "Mariam"
      ],
      [
        2,
        "Mariam"
      ],
      [
        4,
        "Salma"
      ],
      [
        6,
        "Salma"
      ],
      [
        7,
        "Hana"
      ]
    ]
  },
  "sql-left-join-missing/apply": {
    "setup": "INSERT INTO Customers(Id, Name, City) VALUES (6, 'Tarek', 'Tanta');",
    "rows": [
      [
        "Hana"
      ],
      [
        "Tarek"
      ]
    ]
  },
  "sql-left-join-count/apply": {
    "setup": "INSERT INTO Customers(Id, Name, City) VALUES (6, 'Tarek', 'Tanta');",
    "rows": [
      [
        "Mariam",
        2
      ],
      [
        "Ali",
        2
      ],
      [
        "Salma",
        2
      ],
      [
        "Hana",
        0
      ],
      [
        "Tarek",
        0
      ]
    ]
  },
  "sql-cross-join/apply": {
    "setup": "INSERT INTO Rooms(Name) VALUES ('C');",
    "rows": [
      [
        "A",
        "AM"
      ],
      [
        "A",
        "PM"
      ],
      [
        "B",
        "AM"
      ],
      [
        "B",
        "PM"
      ],
      [
        "C",
        "AM"
      ],
      [
        "C",
        "PM"
      ]
    ]
  },
  "sql-self-join/apply": {
    "setup": "INSERT INTO Staff(Id, Name, ManagerId) VALUES (5, 'Mona', 3);",
    "rows": [
      [
        "Ali",
        "Hana"
      ],
      [
        "Omar",
        "Hana"
      ],
      [
        "Nour",
        "Ali"
      ],
      [
        "Mona",
        "Omar"
      ]
    ]
  },
  "sql-exists-paid/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        "Mariam"
      ],
      [
        "Salma"
      ],
      [
        "Hana"
      ]
    ]
  },
  "sql-not-exists-paid/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        "Bag"
      ],
      [
        "Lamp"
      ]
    ]
  },
  "sql-three-way-join/apply": {
    "setup": "UPDATE Orders SET Quantity = 5 WHERE Id = 4;",
    "rows": [
      [
        "Salma",
        "Notebook",
        5
      ]
    ]
  },
  "sql-add-customer/apply": {
    "setup": "INSERT INTO Customers(Id, Name, City) VALUES (6, 'Tarek', 'Tanta');",
    "rows": [
      [
        1,
        "Mariam",
        "Cairo"
      ],
      [
        2,
        "Ali",
        "Giza"
      ],
      [
        3,
        "Salma",
        "Cairo"
      ],
      [
        4,
        "Hana",
        "Mansoura"
      ],
      [
        5,
        "Noor",
        "Cairo"
      ],
      [
        6,
        "Tarek",
        "Tanta"
      ]
    ]
  },
  "sql-set-price/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        1,
        10
      ],
      [
        2,
        30
      ],
      [
        3,
        70
      ],
      [
        4,
        40
      ],
      [
        5,
        90
      ]
    ]
  },
  "sql-remove-cancelled/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1
      ],
      [
        2
      ],
      [
        3
      ],
      [
        4
      ],
      [
        6
      ],
      [
        7
      ]
    ]
  },
  "sql-raise-category-price/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        1,
        15
      ],
      [
        2,
        30
      ],
      [
        3,
        70
      ],
      [
        4,
        40
      ],
      [
        5,
        90
      ]
    ]
  },
  "sql-update-using-case/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1,
        3
      ],
      [
        2,
        2
      ],
      [
        3,
        1
      ],
      [
        4,
        1
      ],
      [
        5,
        0
      ],
      [
        6,
        2
      ],
      [
        7,
        2
      ],
      [
        8,
        0
      ]
    ]
  },
  "sql-archive-paid/apply": {
    "setup": "CREATE TABLE Archive(OrderId INTEGER PRIMARY KEY);\nINSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1
      ],
      [
        2
      ],
      [
        4
      ],
      [
        6
      ],
      [
        7
      ]
    ]
  },
  "sql-upsert-city/apply": {
    "setup": "INSERT INTO Customers(Id, Name, City) VALUES (6, 'Tarek', 'Tanta');",
    "rows": [
      [
        1,
        "Cairo"
      ],
      [
        2,
        "Cairo"
      ],
      [
        3,
        "Cairo"
      ],
      [
        4,
        "Mansoura"
      ],
      [
        6,
        "Tanta"
      ]
    ]
  },
  "sql-fill-department/apply": {
    "setup": "INSERT INTO Students(Id, Name, DepartmentId, Score) VALUES (7, 'Youssef', 3, 95), (8, 'Lina', NULL, 60);",
    "rows": [
      [
        1,
        1
      ],
      [
        2,
        2
      ],
      [
        3,
        1
      ],
      [
        4,
        3
      ],
      [
        5,
        2
      ],
      [
        6,
        3
      ],
      [
        7,
        3
      ],
      [
        8,
        3
      ]
    ]
  },
  "library-loans/insert": {
    "setup": "UPDATE Books SET Title = 'CSS Grid' WHERE Id = 2;",
    "rows": [
      [
        1,
        "CSS Grid"
      ]
    ]
  },
  "sql-above-average/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        "Bag"
      ],
      [
        "Lamp"
      ]
    ]
  },
  "sql-paid-orders-cte/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        10
      ]
    ]
  },
  "sql-union-cities/apply": {
    "setup": "INSERT INTO Customers(Id, Name, City) VALUES (6, 'Tarek', 'Tanta');",
    "rows": [
      [
        "Alexandria"
      ],
      [
        "Cairo"
      ],
      [
        "Giza"
      ],
      [
        "Mansoura"
      ],
      [
        "Tanta"
      ]
    ]
  },
  "sql-intersect-cities/apply": {
    "setup": "UPDATE Customers SET City = 'Giza' WHERE Id = 4;",
    "rows": [
      [
        "Cairo"
      ],
      [
        "Giza"
      ]
    ]
  },
  "sql-running-sum/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1,
        3
      ],
      [
        2,
        5
      ],
      [
        3,
        6
      ],
      [
        4,
        7
      ],
      [
        5,
        11
      ],
      [
        6,
        13
      ],
      [
        7,
        15
      ],
      [
        8,
        20
      ]
    ]
  },
  "sql-customer-row-number/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1,
        1
      ],
      [
        2,
        2
      ],
      [
        8,
        3
      ],
      [
        3,
        1
      ],
      [
        5,
        2
      ],
      [
        4,
        1
      ],
      [
        6,
        2
      ],
      [
        7,
        1
      ]
    ]
  },
  "sql-previous-order/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1,
        null
      ],
      [
        2,
        3
      ],
      [
        3,
        2
      ],
      [
        4,
        1
      ],
      [
        5,
        1
      ],
      [
        6,
        4
      ],
      [
        7,
        2
      ],
      [
        8,
        2
      ]
    ]
  },
  "sql-category-rank/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        "Lamp",
        1
      ],
      [
        "Bag",
        2
      ],
      [
        "Bottle",
        3
      ],
      [
        "Notebook",
        1
      ],
      [
        "Pen",
        2
      ]
    ]
  },
  "sql-category-leaders/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        "Stationery",
        "Notebook"
      ],
      [
        "Accessories",
        "Lamp"
      ]
    ]
  },
  "sql-paid-view/apply": {
    "setup": "INSERT INTO Orders(Id, CustomerId, ProductId, Quantity, Placed, Status) VALUES (7, 4, 3, 2, '2026-12-05', 'paid'), (8, 1, 1, 5, '2026-12-06', 'cancelled');",
    "rows": [
      [
        1
      ],
      [
        2
      ],
      [
        4
      ],
      [
        6
      ],
      [
        7
      ]
    ]
  },
  "sql-add-visibility/apply": {
    "setup": "INSERT INTO Products(Id, Name, Category, Price) VALUES (5, 'Lamp', 'Accessories', 90);",
    "rows": [
      [
        1
      ],
      [
        1
      ],
      [
        1
      ],
      [
        1
      ],
      [
        1
      ]
    ]
  }
};
