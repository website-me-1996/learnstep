const readScores = "int[] scores = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n";
const readScore = "int score = int.Parse(Console.ReadLine()!);\n";
const readNames = 'var names = new List<string> { "Mariam", "Ali", "Nour" };\nstring name = Console.ReadLine()!;\n';

export const csharpLabs = [
  {
    id: "ticket-receipt",
    title: ["احسب ثمن التذاكر", "Calculate a ticket receipt"],
    goal: ["اقرأ العدد، احسب الإجمالي، واطبع سطر فاتورة.", "Read a quantity, calculate the total, and print a receipt line."],
    sketch: [["عدد التذاكر", "Ticket quantity"], ["اضرب في سعر التذكرة", "Multiply by ticket price"], ["إجمالي الفاتورة", "Receipt total"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["مش كل رقم بيتغيّر", "Identify what changes"],
        task: ["السعر 35 ثابت. إيه الرقم اللي بيتغير من زائر للتاني؟", "The ticket price is fixed at 35. Which number changes for each visitor?"],
        options: [["عدد التذاكر", "Quantity"], ["سعر التذكرة الواحدة", "Unit price"]], correct: 0,
        hint: ["العميل بيحدّد عدد التذاكر في كل طلب.", "The visitor chooses the quantity for each order."]
      },
      {
        id: "total", kind: "csharp",
        title: ["احسب المبلغ باسم total", "Calculate the amount in total"],
        task: ["المتغير quantity جاهز. اكتب سطرًا يخزّن عدد التذاكر مضروبًا في 35 في total.", "quantity is ready. Store it multiplied by 35 in total."],
        template: "int quantity = int.Parse(Console.ReadLine()!);\n{{edit}}\nConsole.WriteLine(total);",
        hint: ["اكتب int total، وبعدها عملية الضرب.", "Declare int total, then calculate the product."],
        example: "int total = quantity * 35;",
        cases: [{ input: "3", output: "105" }, { input: "5", output: "175" }]
      },
      {
        id: "receipt", kind: "csharp",
        title: ["خلّي الرقم مفهوم في الفاتورة", "Label the total on the receipt"],
        task: ["اطبع total على شكل Total: 105 لما العدد 3.", "Print total as Total: 105 when there are three tickets."],
        template: "int quantity = int.Parse(Console.ReadLine()!);\n{{total}}\n{{edit}}",
        hint: ["استخدم نص يبدأ بعلامة $ علشان تعرض قيمة total داخل القوسين المعقوفين.", "Use an interpolated string with $ and put total inside braces."],
        example: 'Console.WriteLine($"Total: {total}");',
        cases: [{ input: "3", output: "Total: 105" }, { input: "2", output: "Total: 70" }]
      }
    ]
  },
  {
    id: "passing-score",
    title: ["اتخذ قرارًا حسب درجة الاختبار", "Decide whether a test score passes"],
    goal: ["اختبر درجة على الحد واستخدم الشرط لطباعة النتيجة.", "Test a score at the boundary, then print the outcome."],
    sketch: [["الدرجة", "Score"], ["اختبار حد 60", "Compare against 60"], ["Pass أو Try again", "Pass or Try again"]],
    steps: [
      {
        id: "boundary", kind: "choice", title: ["قرّر وضع الدرجة 60", "Decide how to handle a score of 60"],
        task: ["النجاح يبدأ عند 60. الدرجة اللي تساوي 60 تعتبر إيه؟", "Passing starts at 60. What happens at exactly 60?"],
        options: [["نجاح", "Pass"], ["إعادة المحاولة", "Try again"]], correct: 0,
        hint: ["عبارة «يبدأ عند 60» تشمل الرقم نفسه.", "The words “starts at 60” include the boundary."]
      },
      {
        id: "condition", kind: "csharp",
        title: ["احفظ القرار في متغيّر منطقي", "Store the decision in a Boolean"],
        task: ["عرّف passed بقيمة true لما score تكون 60 أو أكثر.", "Set passed to true when score is 60 or more."],
        template: readScore + "{{edit}}\nConsole.WriteLine(passed);",
        hint: ["اختار >= علشان تشمل 60.", "Use >= so 60 is included."],
        example: "bool passed = score >= 60;",
        cases: [{ input: "60", output: "True" }, { input: "59", output: "False" }, { input: "93", output: "True" }]
      },
      {
        id: "print", kind: "csharp",
        title: ["اكتب الرسالة المناسبة لكل حالة", "Print the message for each outcome"],
        task: ["باستخدام passed، اطبع Pass للناجح وTry again للي يحتاج محاولة أخرى.", "Use passed to print Pass or Try again."],
        template: readScore + "{{condition}}\n{{edit}}",
        starter: "if (passed)\n{\n    \n}\nelse\n{\n    \n}",
        hint: ["استخدم Console.WriteLine في كل فرع.", "Put a Console.WriteLine in each branch."],
        example: 'if (passed) Console.WriteLine("Pass");\nelse Console.WriteLine("Try again");',
        cases: [{ input: "60", output: "Pass" }, { input: "41", output: "Try again" }]
      }
    ]
  },
  {
    id: "score-loop",
    title: ["اجمع درجات مجموعة", "Sum a group of scores"],
    goal: ["تابع حركة عنصر واحد داخل حلقة، واعرف اللي بيتغير بعد كل دورة.", "Follow one item through the loop and see what changes on each pass."],
    sketch: [["الدرجة الحالية", "Current score"], ["زوّد الإجمالي", "Add it to the total"], ["انتقل للدرجة اللي بعدها", "Move to the next score"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["تابع الرقم اللي بيتراكم", "Find the accumulating value"],
        task: ["الإجمالي لحد دلوقتي 10 والدرجة الحالية 20. بعد دورة واحدة يبقى الإجمالي كام؟", "The total so far is 10, and the current score is 20. What's the total after one pass?"],
        options: [["20", "20"], ["30", "30"]], correct: 1,
        hint: ["ضيف الدرجة الحالية للإجمالي الموجود.", "Add the current score to the running total."]
      },
      {
        id: "sum", kind: "csharp",
        title: ["زوّد الإجمالي في كل دورة", "Update the running total in each pass"],
        task: ["اكتب السطر داخل foreach اللي يضيف score إلى total.", "Write the line inside foreach that adds score to total."],
        template: readScores + "int total = 0;\nforeach (int score in scores)\n{\n    {{edit}}\n}\nConsole.WriteLine(total);",
        hint: ["total += score اختصار لجمع القيمة الحالية مع الدرجة.", "total += score adds the score to the current total."],
        example: "total += score;",
        cases: [{ input: "10 20 30", output: "60" }, { input: "4 9", output: "13" }]
      },
      {
        id: "count", kind: "csharp",
        title: ["اعدّ الناجحين بطريقة الحلقة نفسها", "Count passing scores with the same loop"],
        task: ["داخل الحلقة الجديدة، زوّد count بواحد فقط لو الدرجة 60 أو أكتر.", "In the new loop, increment count only for scores of at least 60."],
        template: readScores + "int count = 0;\nforeach (int score in scores)\n{\n    {{edit}}\n}\nConsole.WriteLine(count);",
        hint: ["count يتغيّر داخل if. كل درجة ناجحة تزوده بواحد.", "Update count inside an if. Each passing score adds one."],
        example: "if (score >= 60) count++;",
        cases: [{ input: "50 60 95", output: "2" }, { input: "100 59 58 45", output: "1" }]
      }
    ]
  },
  {
    id: "array-positions",
    title: ["اقرأ عنصرًا من ترتيبه", "Read an array item by its position"],
    goal: ["درّب عينك على الفرق بين الترتيب اللي يكتبه المستخدم وفهرس المصفوفة.", "Map the position a person enters to the array's zero-based index."],
    sketch: [["المستخدم يكتب 1", "User enters 1"], ["الفهرس 0", "Index 0"], ["العنصر الأول", "First item"]],
    steps: [
      {
        id: "plan", kind: "choice",
        title: ["حوّل الرقم اللي يكتبه القارئ", "Convert the reader's position"],
        task: ["المستخدم قال «العنصر التالت». المصفوفة تبدأ من صفر. الفهرس كام؟", "The user asks for the third item. The array starts at zero. Which index is that?"],
        options: [["3", "3"], ["2", "2"]], correct: 1,
        hint: ["اطرح واحد من رقم الترتيب.", "Subtract one from the one-based position."]
      },
      {
        id: "index", kind: "csharp",
        title: ["احسب الفهرس", "Calculate the index"],
        task: ["حوّل position إلى رقم فهرس وخزّنه في index.", "Convert position to an array index and store it in index."],
        template: "int position = int.Parse(Console.ReadLine()!);\n{{edit}}\nConsole.WriteLine(index);",
        hint: ["أول عنصر رقمه البشري 1 وفهرسه 0.", "The first item is position 1 and index 0."],
        example: "int index = position - 1;",
        cases: [{ input: "3", output: "2" }, { input: "1", output: "0" }]
      },
      {
        id: "select", kind: "csharp",
        title: ["اطبع اسم المسار المطلوب", "Print the track at that position"],
        task: ["استخدم index اللي حسبته علشان تقرأ العنصر من tracks وتطبعه.", "Use your calculated index to read the tracks array and print the item."],
        template: 'string[] tracks = { "HTML", "CSS", "JavaScript" };\nint position = int.Parse(Console.ReadLine()!);\n{{index}}\n{{edit}}',
        hint: ["اسم المصفوفة ثم الفهرس بين [ ].", "Use the array name and the index in square brackets."],
        example: "Console.WriteLine(tracks[index]);",
        cases: [{ input: "2", output: "CSS" }, { input: "3", output: "JavaScript" }]
      }
    ]
  },
  {
    id: "guest-list",
    title: ["نظّم قائمة حضور الورشة", "Manage a workshop guest list"],
    goal: ["استخدم List تعيش معاك وهي بتزيد أو تقل أثناء التشغيل.", "Use a list that can grow or shrink as the program runs."],
    sketch: [["قائمة الأسماء", "Guest list"], ["دور على الاسم المطلوب", "Look up the name"], ["أضف أو احذف", "Add or remove"]],
    steps: [
      {
        id: "check", kind: "csharp",
        title: ["اعرف هل الاسم مسجّل", "Check whether a name is registered"],
        task: ["اطبع نتيجة البحث عن name داخل names.", "Print whether names contains name."],
        template: readNames + "{{edit}}",
        hint: ["Contains بيرجع true لو لقى نفس الاسم.", "Contains returns true when it finds the name."],
        example: "Console.WriteLine(names.Contains(name));",
        cases: [{ input: "Mariam", output: "True" }, { input: "Hana", output: "False" }]
      },
      {
        id: "register", kind: "csharp",
        title: ["ضيف الاسم لو جديد", "Add a name only when it is new"],
        task: ["أضف name للقائمة لو مش موجود. البرنامج هيعرض كل الأسماء بعد التعديل.", "Add name if it's missing. The program will show all names afterward."],
        template: readNames + '{{edit}}\nConsole.WriteLine(string.Join(", ", names));',
        hint: ["استخدم !names.Contains(name) كشرط وnames.Add(name) كفعل.", "Check !names.Contains(name) before names.Add(name)."],
        example: "if (!names.Contains(name)) names.Add(name);",
        cases: [{ input: "Hana", output: "Mariam, Ali, Nour, Hana" }, { input: "Mariam", output: "Mariam, Ali, Nour" }]
      },
      {
        id: "cancel", kind: "csharp",
        title: ["الغِ حجز بالاسم", "Cancel a registration by name"],
        task: ["استخدم Remove على القائمة. شوف إيه اللي يحصل لو الاسم مش موجود أصلًا.", "Use Remove on the list. See what happens when the name is absent."],
        template: readNames + '{{edit}}\nConsole.WriteLine(string.Join(", ", names));',
        hint: ["names.Remove(name) يدور على الاسم ويحذفه لو لقاه.", "names.Remove(name) removes the name if it exists."],
        example: "names.Remove(name);",
        cases: [{ input: "Ali", output: "Mariam, Nour" }, { input: "Hana", output: "Mariam, Ali, Nour" }]
      }
    ]
  },
  {
    id: "delivery-method",
    title: ["حوّل قاعدة التوصيل لدالة", "Turn a delivery rule into a method"],
    goal: ["خلي الدالة ترجع قيمة، واستعمل القيمة في حساب تاني.", "Return a value from a method and reuse it in another calculation."],
    sketch: [["قيمة الطلب", "Order subtotal"], ["DeliveryFee", "DeliveryFee"], ["رسوم ترجع للفاتورة", "Fee returned to the receipt"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد اللي لازم يطلع من الدالة", "Choose what the method returns"],
        task: ["جزء الفاتورة محتاج يجمع الرسوم مع المبلغ. الدالة تسلّمه إيه؟", "The receipt needs to add the fee to the subtotal. What should the method give it?"],
        options: [["رقم الرسوم", "The fee as a number"], ["النص «تم الحساب»", "The text “Calculated”"]], correct: 0,
        hint: ["الحساب التالي محتاج قيمة يقدر يجمعها.", "The next calculation needs a value it can add."]
      },
      {
        id: "fee", kind: "csharp",
        title: ["اكتب قاعدة رسوم التوصيل", "Write the delivery fee rule"],
        task: ["داخل DeliveryFee، رجّع 0 لو subtotal وصل 200. في باقي الحالات رجّع 25.", "Inside DeliveryFee, return 0 when subtotal reaches 200. Otherwise return 25."],
        template: "int amount = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(DeliveryFee(amount));\n\nint DeliveryFee(int subtotal)\n{\n    {{edit}}\n}",
        hint: ["جرّب return داخل if وبعدها return للحالة التانية.", "Return inside an if, then return the other case."],
        example: "if (subtotal >= 200) return 0;\nreturn 25;",
        cases: [{ input: "160", output: "25" }, { input: "200", output: "0" }]
      },
      {
        id: "invoice", kind: "csharp",
        title: ["استخدم رقم الرسوم في الفاتورة", "Use the returned fee on the receipt"],
        task: ["اطبع ناتج جمع amount مع القيمة اللي بترجع من DeliveryFee(amount).", "Print amount plus the value returned by DeliveryFee(amount)."],
        template: "int amount = int.Parse(Console.ReadLine()!);\n{{edit}}\n\nint DeliveryFee(int subtotal)\n{\n    {{fee}}\n}",
        hint: ["استدعاء الدالة يتحوّل لقيمة تقدر تدخلها في عملية الجمع.", "The method call evaluates to a number you can add."],
        example: "Console.WriteLine(amount + DeliveryFee(amount));",
        cases: [{ input: "160", output: "185" }, { input: "240", output: "240" }]
      }
    ]
  },
  {
    id: "wallet-object",
    title: ["محفظة تحمي الرصيد", "Build a wallet that protects its balance"],
    goal: ["خلّي كائن Wallet يغيّر رصيده من خلال عملية سحب واضحة.", "Let a Wallet object change its balance through a controlled withdrawal."],
    sketch: [["Wallet", "Wallet"], ["Balance", "Balance"], ["TrySpend يقرّر السحب", "TrySpend checks the withdrawal"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد صاحب قرار السحب", "Decide who controls a withdrawal"],
        task: ["الرصيد يخص Wallet. أين تفحص المبلغ قبل الخصم؟", "Wallet owns the balance. Where do you check the amount before subtracting it?"],
        options: [["داخل TrySpend في Wallet", "Inside Wallet.TrySpend"], ["في سطر طباعة الرصيد", "In the line that prints the balance"]], correct: 0,
        hint: ["العملية اللي بتغيّر الرصيد هي اللي تتحقق منه.", "Check the balance inside the operation that changes it."]
      },
      {
        id: "spend", kind: "csharp",
        title: ["احمِ الرصيد قبل الخصم", "Check the balance before subtracting"],
        task: ["داخل TrySpend، رجّع false لو المبلغ غير موجب أو أكبر من الرصيد. لو ينفع، اخصمه وارجع true.", "Inside TrySpend, reject nonpositive amounts and amounts over the balance. Otherwise subtract and return true."],
        template: "int amount = int.Parse(Console.ReadLine()!);\nvar wallet = new Wallet(100);\nConsole.WriteLine(wallet.TrySpend(amount));\nConsole.WriteLine(wallet.Balance);\n\nclass Wallet\n{\n    public int Balance { get; private set; }\n    public Wallet(int balance) => Balance = balance;\n    public bool TrySpend(int amount)\n    {\n        {{edit}}\n    }\n}",
        hint: ["حط شرط الرفض الأول. بعده تقدر تخصم من Balance.", "Return early for invalid requests, then subtract from Balance."],
        example: "if (amount <= 0 || amount > Balance) return false;\nBalance -= amount;\nreturn true;",
        cases: [{ input: "30", output: "True\n70" }, { input: "120", output: "False\n100" }, { input: "-5", output: "False\n100" }, { input: "100", output: "True\n0" }]
      },
      {
        id: "repeat", kind: "csharp",
        title: ["جرّب عملية تانية على نفس الكائن", "Use the same object for a second withdrawal"],
        task: ["اطلب سحب second من نفس wallet. الرصيد بعد العملية الأولى هو اللي هيتراجع.", "Request a second withdrawal from the same wallet. It should use the updated balance."],
        template: "var wallet = new Wallet(100);\nint first = int.Parse(Console.ReadLine()!);\nint second = int.Parse(Console.ReadLine()!);\nwallet.TrySpend(first);\n{{edit}}\nConsole.WriteLine(wallet.Balance);\n\nclass Wallet\n{\n    public int Balance { get; private set; }\n    public Wallet(int balance) => Balance = balance;\n    public bool TrySpend(int amount)\n    {\n        {{spend}}\n    }\n}",
        hint: ["استدعِ wallet.TrySpend(second) من غير إنشاء محفظة جديدة.", "Call wallet.TrySpend(second) on the same object."],
        example: "wallet.TrySpend(second);",
        cases: [{ input: "30\n25", output: "45" }, { input: "80\n30", output: "20" }]
      }
    ]
  }
];
