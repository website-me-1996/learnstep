// @ts-nocheck — Verbatim practice content migrated from root.
const readScores = "int[] scores = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n";
const readScore = "int score = int.Parse(Console.ReadLine()!);\n";
const readNames = 'var names = new List<string> { "Mariam", "Ali", "Nour" };\nstring name = Console.ReadLine()!;\n';

export const csharpLabs = [
  {
    id: "ticket-receipt",
    title: ["احسب ثمن التذاكر", "Calculate a ticket receipt"],
    goal: ["اقرأ عدد التذاكر، احسب الإجمالي في متغيّر total، واطبع سطر فاتورة واضح بالصيغة Total: ... .", "Read a ticket quantity, compute the total in a variable named total, and print a clear receipt line formatted as Total: ... ."],
    sketch: [["المدخل", "Input"], ["الحساب", "Calculation"], ["السطر المطبوع", "Printed line"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["مش كل رقم بيتغيّر", "Identify what changes"],
        task: ["سعر التذكرة الواحدة ثابت عند 35. أنهي رقم بيتغيّر من زائر للتاني؟", "The ticket price is fixed at 35. Which number changes from one visitor to the next?"],
        options: [["عدد التذاكر", "Quantity"], ["سعر التذكرة الواحدة", "Unit price"]], correct: 0,
        hint: ["العميل بيحدّد عدد التذاكر في كل طلب جديد.", "The visitor chooses how many tickets to buy in each order."],
        detailHint: ["السعر 35 ثابت في كل الطلبات، أما الكمية فهي اللي بتدخل من Console.ReadLine().", "The price stays 35 across orders; the quantity is what comes in from Console.ReadLine()."]
      },
      {
        id: "total", kind: "csharp",
        title: ["احسب المبلغ باسم total", "Calculate the amount in total"],
        task: ["المتغيّر quantity جاهز كعدد صحيح، والكود بعدك بيطبع total. عرّف متغيّرًا صحيحًا باسم total يخزّن quantity مضروبة في 35.", "The int variable quantity is ready, and the code after yours prints total. Declare an int variable named total holding quantity times 35."],
        template: "int quantity = int.Parse(Console.ReadLine()!);\n{{edit}}\nConsole.WriteLine(total);",
        hint: ["عرّف متغيّرًا من النوع int باسم total ثم احفظ فيه حاصل الضرب.", "Declare an int variable named total and store the multiplication result in it."],
        detailHint: ["استخدم معامل الضرب * بين quantity والرقم 35 مع إنهاء السطر بفاصلة منقوطة؛ الكود بعدك هو اللي هيطبع total.", "Multiply quantity by 35 with the * operator and end the statement with a semicolon; the line below yours prints total."],
        example: "int total = quantity * 35;",
        cases: [{ input: "3", output: "105" }, { input: "5", output: "175" }]
      },
      {
        id: "receipt", kind: "csharp",
        title: ["خلّي الرقم مفهوم في الفاتورة", "Label the total on the receipt"],
        task: ["المتغيّران quantity وtotal جاهزان. اطبع سطرًا بصيغة Total: 105 لما العدد 3 باستخدام Console.WriteLine.", "Both quantity and total are ready. Print a line formatted as Total: 105 when quantity is 3 using Console.WriteLine."],
        template: "int quantity = int.Parse(Console.ReadLine()!);\n{{total}}\n{{edit}}",
        hint: ["استخدم نصًا يبدأ بـ $ في C# علشان تدمج قيمة total داخل النص مباشرة.", "Use a C# interpolated string starting with $ to embed total directly in the text."],
        detailHint: ["مرّر لنص Console.WriteLine الصيغة \"Total: {total}\" مسبوقة بعلامة $، مع التأكد من وجود نقطتين ومسافة بعد Total.", "Pass a $-prefixed string containing Total: followed by a space and {total} into Console.WriteLine."],
        example: 'Console.WriteLine($"Total: {total}");',
        cases: [{ input: "3", output: "Total: 105" }, { input: "2", output: "Total: 70" }]
      }
    ]
  },
  {
    id: "passing-score",
    title: ["اتخذ قرارًا حسب درجة الاختبار", "Decide whether a test score passes"],
    goal: ["اختبر الدرجة عند حد النجاح 60، احفظ القرار في passed، واطبع Pass أو Try again.", "Check the score against the passing threshold of 60, store the result in passed, and print Pass or Try again."],
    sketch: [["المدخل", "Input"], ["الشرط", "Condition"], ["القرار المطبوع", "Printed decision"]],
    steps: [
      {
        id: "boundary", kind: "choice", title: ["قرّر وضع الدرجة 60", "Decide how to handle a score of 60"],
        task: ["النجاح بيبدأ عند 60. الدرجة اللي تساوي 60 بالضبط تُعتبر إيه؟", "Passing starts at 60. How is a score of exactly 60 classified?"],
        options: [["نجاح", "Pass"], ["إعادة المحاولة", "Try again"]], correct: 0,
        hint: ["عبارة «يبدأ عند 60» بتشمل الرقم 60 نفسه مش بعده بس.", "The phrase \"starts at 60\" includes 60 itself rather than strictly above it."],
        detailHint: ["كل درجة أكبر من أو تساوي 60 ناجحة، إذن 60 نفسها داخل حالة النجاح.", "Every score greater than or equal to 60 passes, so 60 belongs to Pass."]
      },
      {
        id: "condition", kind: "csharp",
        title: ["احفظ القرار في متغيّر منطقي", "Store the decision in a Boolean"],
        task: ["المتغيّر score جاهز والكود بعدك بيطبع passed. عرّف متغيّرًا منطقيًا bool باسم passed يكون true لما score تكون 60 أو أكثر.", "score is ready and the line after yours prints passed. Declare a bool named passed that is true when score is 60 or more."],
        template: readScore + "{{edit}}\nConsole.WriteLine(passed);",
        hint: ["استخدم معامل المقارنة >= علشان تشمل الدرجة 60.", "Use the >= comparison operator so 60 is included."],
        detailHint: ["اكتب تصريح bool باسم passed على الشمال، والمقارنة بين score و60 بـ >= على اليمين.", "Declare a bool named passed on the left and compare score against 60 using >= on the right."],
        example: "bool passed = score >= 60;",
        cases: [{ input: "60", output: "True" }, { input: "59", output: "False" }, { input: "93", output: "True" }]
      },
      {
        id: "print", kind: "csharp",
        title: ["اكتب الرسالة المناسبة لكل حالة", "Print the message for each outcome"],
        task: ['المتغيّر المنطقي passed جاهز. استخدم if وelse علشان تطبع "Pass" لما passed تكون true و"Try again" لما تكون false.', 'The bool variable passed is ready. Use if and else to print "Pass" when passed is true and "Try again" otherwise.'],
        template: readScore + "{{condition}}\n{{edit}}",
        starter: "if (passed)\n{\n    \n}\nelse\n{\n    \n}",
        hint: ["كل فرع من فرعي if وelse محتاج جملة Console.WriteLine خاصة بيه.", "Each branch of if and else needs its own Console.WriteLine call."],
        detailHint: ["في فرع if اطبع النص Pass، وفي فرع else اطبع النص Try again بنفس حالة الحروف والمسافة.", "Print Pass in the if branch and Try again in the else branch, matching capitalization and spacing."],
        example: 'if (passed) Console.WriteLine("Pass");\nelse Console.WriteLine("Try again");',
        cases: [{ input: "60", output: "Pass" }, { input: "41", output: "Try again" }]
      }
    ]
  },
  {
    id: "score-loop",
    title: ["اجمع درجات مجموعة", "Sum a group of scores"],
    goal: ["تتبّع متغيّرًا بيتراكم جوّه حلقة foreach، واستخدم نفس الفكرة لجمع الدرجات ثم عدّ الناجحين.", "Track an accumulator inside a foreach loop, first to sum all scores and then to count passing ones."],
    sketch: [["عنصر حالي", "Current item"], ["تحديث", "Update"], ["الانتقال للتالي", "Next item"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["تابع الرقم اللي بيتراكم", "Find the accumulating value"],
        task: ["المجموع لحد دلوقتي 10 والدرجة الحالية 20. بعد دورة واحدة من الجمع هيبقى المجموع كام؟", "The running total so far is 10 and the current score is 20. What is the total after one pass?"],
        options: [["20", "20"], ["30", "30"]], correct: 1,
        hint: ["إحنا بنضيف الدرجة الجديدة على المجموع اللي اتجمع قبل كده.", "Add the new score on top of the previous running total."],
        detailHint: ["لو استبدلنا المجموع بـ 20 هنضيع الدرجات القديمة؛ الصحيح إننا نجمع 10 + 20.", "Replacing the total with 20 loses earlier scores; accumulate by adding 10 + 20."]
      },
      {
        id: "sum", kind: "csharp",
        title: ["زوّد الإجمالي في كل دورة", "Update the running total in each pass"],
        task: ["المتغيّران total وscore جاهزان داخل حلقة foreach والكود بعد الحلقة بيطبع total. اكتب السطر اللي بيجمع score على total.", "total and score are ready inside the foreach loop and the code after it prints total. Write the statement that adds score to total."],
        template: readScores + "int total = 0;\nforeach (int score in scores)\n{\n    {{edit}}\n}\nConsole.WriteLine(total);",
        hint: ["معامل الجمع والتخزين += بيضيف القيمة اللي على اليمين للمتغيّر اللي على الشمال.", "The compound += operator adds the right-hand value into the left-hand variable."],
        detailHint: ["اكتب جملة واحدة فقط داخل أقواس الحلقة تُحدّث total بقيمة score من غير ما تعيد تعريف total.", "Write a single statement inside the loop body updating total by score without redeclaring total."],
        example: "total += score;",
        cases: [{ input: "10 20 30", output: "60" }, { input: "4 9", output: "13" }]
      },
      {
        id: "count", kind: "csharp",
        title: ["اعدّ الناجحين بطريقة الحلقة نفسها", "Count passing scores with the same loop"],
        task: ["المتغيّران count وscore جاهزان داخل حلقة foreach. زوّد count بمقدار 1 فقط لما تكون score تساوي 60 أو أكثر.", "count and score are ready inside the foreach loop. Increment count by 1 only when score is 60 or higher."],
        template: readScores + "int count = 0;\nforeach (int score in scores)\n{\n    {{edit}}\n}\nConsole.WriteLine(count);",
        hint: ["حط الزيادة count++ داخل شرط if يفحص score.", "Guard count++ inside an if condition that checks score."],
        detailHint: ["الشرط المطلوب هو مقارنة score بـ 60 باستخدام >= علشان تشمل الدرجة 60 نفسها.", "Use >= to compare score with 60 so a score of exactly 60 is counted."],
        example: "if (score >= 60) count++;",
        cases: [{ input: "50 60 95", output: "2" }, { input: "100 59 58 45", output: "1" }]
      }
    ]
  },
  {
    id: "array-positions",
    title: ["اقرأ عنصرًا من ترتيبه", "Read an array item by its position"],
    goal: ["حوّل الترتيب البشري اللي يبدأ من 1 إلى فهرس مصفوفة يبدأ من 0 واقرأ العنصر الصحيح من tracks.", "Convert a 1-based human position to a 0-based array index and print the matching item from tracks."],
    sketch: [["ترتيب بشري", "Human position"], ["تحويل للفهرس", "Index shift"], ["عنصر المصفوفة", "Array item"]],
    steps: [
      {
        id: "plan", kind: "choice",
        title: ["حوّل الرقم اللي يكتبه القارئ", "Convert the reader's position"],
        task: ["المستخدم طلب «العنصر التالت». المصفوفة في C# تبدأ فهارسها من 0. الفهرس هيكون كام؟", "The user asks for the third item. C# arrays start at index 0. What index is that?"],
        options: [["3", "3"], ["2", "2"]], correct: 1,
        hint: ["أول عنصر عند الفهرس 0، والتاني عند 1، كمّل العدّ للتالت.", "The first item sits at index 0 and the second at 1; keep counting to the third."],
        detailHint: ["دايمًا اطرح 1 من الترتيب اللي بيكتبه المستخدم علشان توصل لفهرس المصفوفة.", "Always subtract 1 from the 1-based position to get the zero-based index."]
      },
      {
        id: "index", kind: "csharp",
        title: ["احسب الفهرس", "Calculate the index"],
        task: ["المتغيّر position جاهز والكود بعدك بيطبع index. عرّف متغيّرًا صحيحًا int اسمه index يساوي position ناقص 1.", "position is ready and the code after yours prints index. Declare an int named index equal to position minus 1."],
        template: "int position = int.Parse(Console.ReadLine()!);\n{{edit}}\nConsole.WriteLine(index);",
        hint: ["عرّف int index ثم اطرح 1 من position.", "Declare int index and subtract 1 from position."],
        detailHint: ["اكتب المعادلة على اليمين position - 1 واحفظها في متغيّر int جديد باسم index.", "Place position - 1 on the right and store it in a new int named index."],
        example: "int index = position - 1;",
        cases: [{ input: "3", output: "2" }, { input: "1", output: "0" }]
      },
      {
        id: "select", kind: "csharp",
        title: ["اطبع اسم المسار المطلوب", "Print the track at that position"],
        task: ["المصفوفة tracks والمتغيّر index جاهزان. اطبع العنصر اللي في المكان index داخل tracks باستخدام Console.WriteLine.", "Both the tracks array and index variable are ready. Print the element at index inside tracks using Console.WriteLine."],
        template: 'string[] tracks = { "HTML", "CSS", "JavaScript" };\nint position = int.Parse(Console.ReadLine()!);\n{{index}}\n{{edit}}',
        hint: ["للوصول لعنصر في مصفوفة اكتب اسم المصفوفة وبعده الفهرس بين أقواس مربّعة [ ].", "Access an array element with the array name followed by the index in square brackets [ ]."],
        detailHint: ["مرّر العنصر tracks[index] مباشر داخل Console.WriteLine من غير علامات تنصيص.", "Pass tracks[index] directly to Console.WriteLine without quotes."],
        example: "Console.WriteLine(tracks[index]);",
        cases: [{ input: "2", output: "CSS" }, { input: "3", output: "JavaScript" }]
      }
    ]
  },
  {
    id: "guest-list",
    title: ["نظّم قائمة حضور الورشة", "Manage a workshop guest list"],
    goal: ["استخدم List<string> للبحث عن اسم في names، وإضافة الأسماء الجديدة فقط، وحذف اسم عند الإلغاء.", "Use List<string> to check whether name exists in names, add only new names, and remove a name when canceling."],
    sketch: [["قائمة الأسماء", "Guest list"], ["فحص", "Check"], ["تعديل", "Update"]],
    steps: [
      {
        id: "check", kind: "csharp",
        title: ["اعرف هل الاسم مسجّل", "Check whether a name is registered"],
        task: ["القائمة names والمتغيّر name جاهزان. اطبع نتيجة true أو false اللي بتقول هل name موجود داخل names.", "The names list and name variable are ready. Print true or false indicating whether name is inside names."],
        template: readNames + "{{edit}}",
        hint: ["دالة Contains على القائمة بترجّع قيمة منطقية bool.", "The Contains method on a list returns a bool."],
        detailHint: ["استدعِ Contains على names ومرّر لها name داخل Console.WriteLine.", "Pass the call checking Contains for name on names into Console.WriteLine."],
        example: "Console.WriteLine(names.Contains(name));",
        cases: [{ input: "Mariam", output: "True" }, { input: "Hana", output: "False" }]
      },
      {
        id: "register", kind: "csharp",
        title: ["ضيف الاسم لو جديد", "Add a name only when it is new"],
        task: ["القائمة names والمتغيّر name جاهزان والكود بعدك بيطبع القائمة بـ Join. أضف name إلى names فقط لو مش موجود فيها بالفعل.", "names and name are ready, and the line after yours joins and prints names. Add name to names only when it is not already present."],
        template: readNames + '{{edit}}\nConsole.WriteLine(string.Join(", ", names));',
        hint: ["انفِ نتيجة Contains باستخدام ! قبل ما تضيف الاسم بـ Add.", "Negate Contains with ! inside an if check before calling Add."],
        detailHint: ["لو ! مع Contains رجّعت true، استدعِ Add على names لتمرير name؛ وما تعيدش طباعة القائمة لأن السطر اللي تحت بيطبعها.", "Inside the if checking negated Contains, call Add on names with name; do not print because the line below prints."],
        example: "if (!names.Contains(name)) names.Add(name);",
        cases: [{ input: "Hana", output: "Mariam, Ali, Nour, Hana" }, { input: "Mariam", output: "Mariam, Ali, Nour" }]
      },
      {
        id: "cancel", kind: "csharp",
        title: ["الغِ حجز بالاسم", "Cancel a registration by name"],
        task: ["القائمة names والمتغيّر name جاهزان والكود بعدك بيطبع القائمة. احذف name من names (لو مش موجود ما بيحصلش خطأ).", "names and name are ready, and the line below prints names. Remove name from names (if absent, nothing crashes)."],
        template: readNames + '{{edit}}\nConsole.WriteLine(string.Join(", ", names));',
        hint: ["دالة Remove على List<string> بتدور على العنصر وتحذفه لو لقته.", "The Remove method on List<string> deletes the matching item if present."],
        detailHint: ["اكتب سطرًا واحدًا يستدعي Remove على names مع تمرير name؛ الطباعة جاهزة بعد كودك.", "Write a single statement calling Remove on names with name; printing is already handled below."],
        example: "names.Remove(name);",
        cases: [{ input: "Ali", output: "Mariam, Nour" }, { input: "Hana", output: "Mariam, Ali, Nour" }]
      }
    ]
  },
  {
    id: "delivery-method",
    title: ["حوّل قاعدة التوصيل لدالة", "Turn a delivery rule into a method"],
    goal: ["اكتب قاعدة رسوم التوصيل داخل دالة DeliveryFee بترجع رقمًا، ثم اجمع قيمتها مع amount في الفاتورة.", "Implement the delivery fee rule inside DeliveryFee returning a number, then add its return value to amount."],
    sketch: [["قيمة الطلب", "Order subtotal"], ["حساب الرسوم", "Fee logic"], ["الإجمالي الراجع", "Returned total"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد اللي لازم يطلع من الدالة", "Choose what the method returns"],
        task: ["جزء الفاتورة محتاج يجمع رسوم التوصيل مع قيمة الطلب. الدالة لازم ترجّع إيه؟", "The invoice needs to add the delivery fee to the order subtotal. What should the method return?"],
        options: [["رقم الرسوم", "The fee as a number"], ["النص «تم الحساب»", "The text “Calculated”"]], correct: 0,
        hint: ["أي عملية جمع حسابية محتاجة رقمًا تجمعه مع المبلغ.", "Arithmetic addition requires a numeric value to add to the subtotal."],
        detailHint: ["النص «تم الحساب» ما ينفعش يتجمع على amount؛ المطلوب رقم الرسوم نفسه (0 أو 25).", "Text cannot be added to amount; the method must return the numeric fee (0 or 25)."]
      },
      {
        id: "fee", kind: "csharp",
        title: ["اكتب قاعدة رسوم التوصيل", "Write the delivery fee rule"],
        task: ["داخل الدالة DeliveryFee(int subtotal)، ارجع 0 بـ return لو subtotal تساوي 200 أو أكثر، وإلا ارجع 25.", "Inside DeliveryFee(int subtotal), return 0 when subtotal is 200 or more, and return 25 otherwise."],
        template: "int amount = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(DeliveryFee(amount));\n\nint DeliveryFee(int subtotal)\n{\n    {{edit}}\n}",
        hint: ["استخدم if لفحص subtotal >= 200 وارجع 0، وبعدها ارجع 25 للحالات الباقية.", "Use if to check subtotal >= 200 and return 0, then return 25 for everything else."],
        detailHint: ["ما تستخدمش Console.WriteLine داخل الدالة لأن الاستدعاء فوق هو اللي بيطبع القيمة الراجعة من return.", "Do not call Console.WriteLine inside the method because the caller above prints what return sends back."],
        example: "if (subtotal >= 200) return 0;\nreturn 25;",
        cases: [{ input: "160", output: "25" }, { input: "200", output: "0" }]
      },
      {
        id: "invoice", kind: "csharp",
        title: ["استخدم رقم الرسوم في الفاتورة", "Use the returned fee on the receipt"],
        task: ["المتغيّر amount والدالة DeliveryFee جاهزان. اطبع ناتج جمع amount مع قيمة استدعاء DeliveryFee(amount).", "amount and DeliveryFee are ready. Print the sum of amount and the value returned by DeliveryFee(amount)."],
        template: "int amount = int.Parse(Console.ReadLine()!);\n{{edit}}\n\nint DeliveryFee(int subtotal)\n{\n    {{fee}}\n}",
        hint: ["استدعاء الدالة DeliveryFee(amount) بيتحوّل لرقم تقدر تجمعه مباشرة على amount.", "Calling DeliveryFee(amount) evaluates to a number you can add straight to amount."],
        detailHint: ["مرّر مجموع amount + استدعاء DeliveryFee مع amount داخل Console.WriteLine.", "Inside Console.WriteLine, add amount to the call to DeliveryFee with amount as its argument."],
        example: "Console.WriteLine(amount + DeliveryFee(amount));",
        cases: [{ input: "160", output: "185" }, { input: "240", output: "240" }]
      }
    ]
  },
  {
    id: "wallet-object",
    title: ["محفظة تحمي الرصيد", "Build a wallet that protects its balance"],
    goal: ["اكتب منطق الحماية داخل TrySpend في كائن Wallet لمنع السحب غير الصحيح، ثم جرّب سحبتين متتاليتين على نفس المحفظة.", "Guard withdrawals inside Wallet.TrySpend to protect Balance, then perform two sequential withdrawals on the same wallet object."],
    sketch: [["الكائن", "Object"], ["الرصيد", "Balance"], ["قرار السحب", "Withdrawal check"]],
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد صاحب قرار السحب", "Decide who controls a withdrawal"],
        task: ["الخاصية Balance ملك لكائن Wallet ومضبوطة private set. فين أنسب مكان لفحص المبلغ قبل الخصم؟", "Balance belongs to Wallet with a private setter. Where should you validate the amount before subtracting it?"],
        options: [["داخل TrySpend في Wallet", "Inside Wallet.TrySpend"], ["في سطر طباعة الرصيد", "In the line that prints the balance"]], correct: 0,
        hint: ["قاعدة حماية البيانات لازم تتحط داخل الدالة اللي بتغيّر الرصيد نفسه.", "Validation belongs inside the method responsible for mutating the balance."],
        detailHint: ["سطر الطباعة بيعرض الرصيد فقط ومالوش صلاحية تعديل Balance؛ الفحص لازم يكون داخل TrySpend.", "The print line only reads Balance; the guard must live inside TrySpend where Balance changes."]
      },
      {
        id: "spend", kind: "csharp",
        title: ["احمِ الرصيد قبل الخصم", "Check the balance before subtracting"],
        task: ["داخل TrySpend(int amount)، ارجع false لو amount أقل من أو يساوي 0 أو أكبر من Balance. وإلا اخصم amount من Balance وارجع true.", "Inside TrySpend(int amount), return false if amount <= 0 or amount > Balance. Otherwise subtract amount from Balance and return true."],
        template: "int amount = int.Parse(Console.ReadLine()!);\nvar wallet = new Wallet(100);\nConsole.WriteLine(wallet.TrySpend(amount));\nConsole.WriteLine(wallet.Balance);\n\nclass Wallet\n{\n    public int Balance { get; private set; }\n    public Wallet(int balance) => Balance = balance;\n    public bool TrySpend(int amount)\n    {\n        {{edit}}\n    }\n}",
        hint: ["ابدأ بشرط if يجمع الحالتين المرفوضتين بـ || ويرجّع false مبكرًا.", "Start with an early return false when either invalid condition holds, joined by ||."],
        detailHint: ["بعد شرط الرفض، استخدم -= لخصم amount من Balance وبعدها سطر أخير يرجّع true.", "After the guard, subtract amount from Balance with -= and finish with return true."],
        example: "if (amount <= 0 || amount > Balance) return false;\nBalance -= amount;\nreturn true;",
        cases: [{ input: "30", output: "True\n70" }, { input: "120", output: "False\n100" }, { input: "-5", output: "False\n100" }, { input: "100", output: "True\n0" }]
      },
      {
        id: "repeat", kind: "csharp",
        title: ["جرّب عملية تانية على نفس الكائن", "Use the same object for a second withdrawal"],
        task: ["المتغيّر wallet اتنفّذ عليه السحب الأول first، والمتغيّر second جاهز والكود بعدك بيطبع Balance. نفّذ عملية سحب تانية لقيمة second على نفس wallet.", "wallet already ran the first withdrawal using first, second is ready, and the line below prints Balance. Perform a second withdrawal of second on the same wallet."],
        template: "var wallet = new Wallet(100);\nint first = int.Parse(Console.ReadLine()!);\nint second = int.Parse(Console.ReadLine()!);\nwallet.TrySpend(first);\n{{edit}}\nConsole.WriteLine(wallet.Balance);\n\nclass Wallet\n{\n    public int Balance { get; private set; }\n    public Wallet(int balance) => Balance = balance;\n    public bool TrySpend(int amount)\n    {\n        {{spend}}\n    }\n}",
        hint: ["استدعِ TrySpend على نفس الكائن wallet مع تمرير second.", "Call TrySpend on the existing wallet instance with second."],
        detailHint: ["ما تعملش new Wallet جديدة علشان الرصيد المتبقي بعد first ما يضيعش؛ استدعِ فقط TrySpend بالمتغيّر second.", "Do not create a new Wallet or you will lose the updated balance; just call TrySpend with second."],
        example: "wallet.TrySpend(second);",
        cases: [{ input: "30\n25", output: "45" }, { input: "80\n30", output: "20" }]
      }
    ]
  }
];
