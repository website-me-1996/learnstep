import { sameText, shortPractice } from "./practice-exercise.js";

const integer = "int n = int.Parse(Console.ReadLine()!);";
const numberPair = "int a = int.Parse(Console.ReadLine()!);\nint b = int.Parse(Console.ReadLine()!);";
const text = 'string text = Console.ReadLine() ?? "";';
const array = 'int[] values = Console.ReadLine()!.Split(\' \', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();';
const list = 'List<int> values = Console.ReadLine()!.Split(\' \', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToList();';
const words = 'string[] words = Console.ReadLine()!.Split(\' \', StringSplitOptions.RemoveEmptyEntries);';
const show = expression => "Console.WriteLine(" + expression + ");";
const lines = expression => show('string.Join(",", ' + expression + ')');

const topics = [
  {
    topic: "csharp-values", level: "beginner",
    focus: ["تعبير يحوّل القيم إلى الناتج", "An expression that transforms the input"],
    hint: ["حدّد القيم الداخلة والعملية اللي هتغيّرها.", "Identify the inputs and the operation that transforms them."],
    detail: ["حط التعبير المطلوب جوّه Console.WriteLine عشان تشوف ناتجه.", "Put the expression inside Console.WriteLine to see its result."],
    drills: [
      ["later-age", ["احسب السن بعد خمس سنين", "Calculate an age five years later"], ["اطبع n بعد زيادة 5.", "Print n increased by 5."], integer, show("n + 5"), [["18", 23], ["40", 45]]],
      ["remaining-budget", ["احسب الباقي من الميزانية", "Calculate the remaining budget"], ["اطرح المصروف b من الميزانية a واطبع الباقي.", "Subtract spending b from budget a and print what remains."], numberPair, show("a - b"), [["100\n40", 60], ["50\n50", 0]]],
      ["rectangle-area", ["مساحة مستطيل من بُعدين", "Calculate a rectangle’s area"], ["اضرب الطول a في العرض b.", "Print length a multiplied by width b."], numberPair, show("a * b"), [["4\n7", 28], ["8\n3", 24]]],
      ["complete-boxes", ["عدّ الصناديق الكاملة", "Count full boxes"], ["كل صندوق فيه 6 وحدات. اقسم n قسمة صحيحة واطبع عدد الصناديق.", "Each box holds 6 units. Print the whole-box count from n."], integer, show("n / 6"), [["17", 2], ["6", 1]]],
      ["leftover-boxes", ["الوحدات اللي فاضت بعد التعبئة", "Count units left after packing"], ["اطبع الباقي بعد توزيع n وحدة على صناديق حجمها 6.", "Print the remainder after packing n units in groups of 6."], integer, show("n % 6"), [["17", 5], ["12", 0]]],
      ["fractional-average", ["متوسط يحتفظ بنصف الدرجة", "Keep fractional values in an average"], ["اطبع متوسط a وb من غير قسمة صحيحة.", "Print the average of a and b without integer truncation."], numberPair, show("(a + b) / 2.0"), [["3\n4", "3.5"], ["8\n9", "8.5"]]],
      ["character-count", ["عدّ حروف النص", "Count characters in text"], ["اطبع طول text باستخدام خاصية Length.", "Print the length of text using Length."], text, show("text.Length"), [["Learn", 5], ["Test case", 9]]],
      ["greeting-format", ["اعمل رسالة باسم المتدرّب", "Build a personalized greeting"], ['اطبع "Welcome, NAME!" باستخدام text مكان NAME.', 'Print "Welcome, NAME!" with text as NAME.'], text, 'Console.WriteLine($"Welcome, {text}!");', [["Mariam", "Welcome, Mariam!"], ["Omar", "Welcome, Omar!"]]],
      ["trimmed-length", ["اطبع الطول من غير الفراغات المحيطة", "Measure text after trimming"], ["نظّف طرفي text قبل قراءة الطول.", "Remove surrounding whitespace before measuring text."], text, show("text.Trim().Length"), [["  SQL  ", 3], [" C# ", 2]]]
    ]
  },
  {
    topic: "csharp-decisions", level: "beginner",
    focus: ["شرط يختار الناتج المناسب", "A condition that selects the appropriate result"],
    hint: ["حدّد الحدّ والحالة اللي عنده قبل كتابة المقارنة.", "Identify the boundary and what should happen at that exact value."],
    detail: ["جرّب التعبير على قيمة بتنجح وقيمة تانية بتروح للفرع الآخر.", "Trace the expression once for each outcome."],
    drills: [
      ["even-number", ["هل العدد زوجي؟", "Identify an even number"], ["اطبع True لو باقي قسمة n على 2 يساوي صفر.", "Print True if n is evenly divisible by 2."], integer, show("n % 2 == 0"), [["8", "True"], ["7", "False"]]],
      ["adult-entry", ["حد السن للدخول", "Check the age requirement"], ['اطبع "Allowed" من سن 18، وإلا "Wait".', 'Print "Allowed" at age 18 and above, otherwise "Wait".'], integer, show('n >= 18 ? "Allowed" : "Wait"'), [["18", "Allowed"], ["17", "Wait"]]],
      ["positive-zero-negative", ["صنّف إشارة العدد", "Classify the sign of a number"], ['اطبع "Positive" أو "Zero" أو "Negative" حسب n.', 'Print "Positive", "Zero", or "Negative" for n.'], integer, show('n > 0 ? "Positive" : n < 0 ? "Negative" : "Zero"'), [["-2", "Negative"], ["0", "Zero"], ["4", "Positive"]]],
      ["in-score-range", ["درجة جوّه النطاق الصحيح", "Validate a score range"], ["اطبع True لو n من 0 لحد 100 شاملًا الطرفين.", "Print True when n is between 0 and 100 inclusive."], integer, show("n >= 0 && n <= 100"), [["100", "True"], ["101", "False"], ["-1", "False"]]],
      ["weekend-or-holiday", ["حدّد يوم الإجازة", "Check if a day is a day off"], ['اطبع True لو text يساوي "Friday" أو "Holiday".', 'Print True when text is "Friday" or "Holiday".'], text, show('text == "Friday" || text == "Holiday"'), [["Holiday", "True"], ["Monday", "False"]]],
      ["invalid-quantity", ["ارفض العدد اللي مش موجب", "Reject non-positive quantities"], ["باستخدام !، اطبع True لو n مش أكبر من صفر.", "Use ! to print True when n is not greater than zero."], integer, show("!(n > 0)"), [["0", "True"], ["3", "False"]]],
      ["shipping-category", ["اختر تعريفة الشحن", "Select a delivery fee"], ["باستخدام switch expression، اطبع 0 لـ pickup، و20 لـ local، و50 للباقي.", "Use a switch expression: pickup costs 0, local costs 20, and other values cost 50."], text, show('text switch { "pickup" => 0, "local" => 20, _ => 50 }'), [["pickup", 0], ["local", 20], ["remote", 50]]],
      ["try-parse-quantity", ["حوّل كمية ممكن تكون مكتوبة غلط", "Parse a possibly invalid quantity"], ['لو int.TryParse نجح اطبع العدد، وإلا اطبع "Invalid".', 'Print the number when int.TryParse succeeds, or "Invalid".'], text, 'if (int.TryParse(text, out int quantity)) Console.WriteLine(quantity);\nelse Console.WriteLine("Invalid");', [["17", 17], ["two", "Invalid"]]],
      ["blank-name-fallback", ["اسم احتياطي للحقل الفاضي", "Display a fallback for a blank name"], ['اطبع "Guest" لو text كله مسافات أو فاضي، وإلا text بعد Trim.', 'Print "Guest" for empty or whitespace-only text, otherwise the trimmed text.'], text, show('string.IsNullOrWhiteSpace(text) ? "Guest" : text.Trim()'), [["   ", "Guest"], [" Nour ", "Nour"]]]
    ]
  },
  {
    topic: "csharp-loops", level: "intermediate",
    focus: ["تكرار بتغيّر واضح لكل دورة", "Repetition with a clear update on each pass"],
    hint: ["ابدأ بأول قيمة، وحدّد إمتى الحلقة تقف.", "Choose the first value and decide when the loop stops."],
    detail: ["اكتب تحديثًا واحدًا لكل دورة. تتبّع قيمة المتغيّر قبل وبعد أول دورتين.", "Apply one update per pass. Trace the changing value through the first two iterations."],
    drills: [
      ["sum-through-n", ["اجمع العدّ من ١ لحد n", "Sum integers from 1 through n"], ["عدّل total بحلقة for تجمع من 1 لحد n. الطباعة جاهزة.", "Use a for loop to accumulate 1 through n into total. Printing is ready."], integer + "\nint total = 0;\n{{edit}}\nConsole.WriteLine(total);", "for (int i = 1; i <= n; i++) total += i;", [["5", 15], ["1", 1]]],
      ["countdown", ["عدّ رجوع لحد الصفر", "Count down to zero"], ["استخدم while تقلّل n وتطبع من n لحد الصفر، كل رقم في سطر.", "Use while to print from n down to zero, one value per line."], integer, "while (n >= 0) { Console.WriteLine(n); n--; }", [["3", "3\n2\n1\n0"], ["0", "0"]]],
      ["foreach-squares", ["اطبع مربع كل عنصر", "Print each element’s square"], ["استخدم foreach واطبع مربع كل قيمة بسطر.", "Use foreach to print each value squared on its own line."], array, "foreach (int value in values) Console.WriteLine(value * value);", [["2 3 -4", "4\n9\n16"], ["0 6", "0\n36"]]],
      ["skip-negatives", ["اتخطّى القيم السالبة", "Skip negative values"], ["استعمل continue لتعدّي السالب، واطبع باقي الأرقام في أسطر.", "Use continue to skip negatives and print the rest on separate lines."], array, "foreach (int value in values) { if (value < 0) continue; Console.WriteLine(value); }", [["-2 0 5", "0\n5"], ["4 -1 7", "4\n7"]]],
      ["stop-at-sentinel", ["اقفل الحلقة عند الصفر", "Stop the loop at zero"], ["اطبع القيم اللي قبل أول صفر باستخدام break.", "Use break to print the values before the first zero."], array, "foreach (int value in values) { if (value == 0) break; Console.WriteLine(value); }", [["1 4 0 9", "1\n4"], ["0 2", ""]]],
      ["count-large-values", ["عدّ القيم من ١٠ لفوق", "Count values of at least 10"], ["زود count في foreach لما القيمة تبقى 10 أو أعلى.", "Increment count inside foreach for values of at least 10."], array + "\nint count = 0;\n{{edit}}\nConsole.WriteLine(count);", "foreach (int value in values) if (value >= 10) count++;", [["9 10 12", 2], ["0 3", 0]]],
      ["product-loop", ["اضرب عناصر المصفوفة بالتتابع", "Multiply array values in sequence"], ["حدّث product في كل دورة عشان تضرب الأرقام كلها.", "Update product on each pass to multiply all the values."], array + "\nint product = 1;\n{{edit}}\nConsole.WriteLine(product);", "foreach (int value in values) product *= value;", [["2 3 4", 24], ["5 0 2", 0]]],
      ["nested-position-pairs", ["اطبع إحداثيات شبكة صغيرة", "Print positions in a small grid"], ["اكتب حلقتين من 1 لحد a للصفوف وb للأعمدة. اطبع كل زوج بصيغة row,col.", "Loop over rows 1 through a and columns 1 through b. Print each pair as row,col."], numberPair, 'for (int row = 1; row <= a; row++)\n    for (int col = 1; col <= b; col++) Console.WriteLine($"{row},{col}");', [["2\n2", "1,1\n1,2\n2,1\n2,2"], ["1\n2", "1,1\n1,2"]]],
      ["first-match-index", ["قف عند أول مكان لقيمة", "Find the first matching index"], ["دوّر بحلقة for على أول 5. غيّر index ثم اخرج بـ break.", "Use a for loop to find the first 5. Set index and break out."], array + "\nint index = -1;\n{{edit}}\nConsole.WriteLine(index);", "for (int i = 0; i < values.Length; i++) { if (values[i] == 5) { index = i; break; } }", [["7 5 5", 1], ["4 7", -1]]]
    ]
  },
  {
    topic: "csharp-collections", level: "intermediate",
    focus: ["اختيار أو تعديل عناصر في مجموعة", "Select or update items in a collection"],
    hint: ["خد بالك من نوع المجموعة وهل الوصول بفهرس أو مفتاح.", "Check the collection type and whether it uses an index or a key."],
    detail: ["تتبّع العنصر اللي هيتغيّر، وبعدها اطبع الحالة الجديدة أو القيمة المطلوبة.", "Trace which item is affected, then print the required value or updated state."],
    drills: [
      ["last-array-value", ["آخر قيمة من طول المصفوفة", "Read the last array value"], ["اطبع آخر عنصر من values عن طريق Length.", "Print the final item of values using Length."], array, show("values[values.Length - 1]"), [["9 8", 8], ["7", 7]]],
      ["reverse-index", ["اقرأ المصفوفة من آخرها", "Use an index from the end"], ["استخدم ^2 لطباعة العنصر قبل الأخير.", "Use ^2 to print the second-to-last item."], array, show("values[^2]"), [["2 4 8", 4], ["5 3", 5]]],
      ["swap-array-ends", ["بدّل أول وآخر عنصر", "Swap the first and last elements"], ["بدّل values[0] وvalues[^1]. الطباعة جاهزة.", "Swap values[0] and values[^1]. Printing is ready."], array + '\n{{edit}}\nConsole.WriteLine(string.Join(",", values));', "(values[0], values[^1]) = (values[^1], values[0]);", [["1 2 3", "3,2,1"], ["9 6", "6,9"]]],
      ["append-list-item", ["ضيف حجز لقائمة", "Append a reservation to a list"], ["ضيف 9 لنهاية values.", "Append 9 to values."], list + '\n{{edit}}\nConsole.WriteLine(string.Join(",", values));', "values.Add(9);", [["1 4", "1,4,9"], ["7", "7,9"]]],
      ["remove-at-index", ["احذف أول عنصر من قائمة", "Remove the first list item"], ["احذف العنصر عند الفهرس صفر، ثم لاحظ تحرّك العناصر.", "Remove the item at index zero and observe the new positions."], list + '\n{{edit}}\nConsole.WriteLine(string.Join(",", values));', "values.RemoveAt(0);", [["2 4 6", "4,6"], ["7", ""]]],
      ["dictionary-lookup", ["استعلم عن سعر بمفتاح", "Look up a price by key"], ['استخدم TryGetValue لطباعة السعر أو "Missing".', 'Use TryGetValue to print the price or "Missing".'], text + '\nvar prices = new Dictionary<string, int> { ["Pen"] = 10, ["Bag"] = 40 };', 'if (prices.TryGetValue(text, out int price)) Console.WriteLine(price);\nelse Console.WriteLine("Missing");', [["Pen", 10], ["Pencil", "Missing"]]],
      ["distinct-ids", ["عدّ المعرّفات المختلفة", "Count distinct IDs"], ["حوّل values لـ HashSet واطبع عدد المعرّفات الفريدة.", "Build a HashSet from values and print the number of unique IDs."], array, show("new HashSet<int>(values).Count"), [["3 3 7", 2], ["2 2 2", 1]]],
      ["serve-queue-head", ["نفّذ أول طلب في الطابور", "Serve the first queued request"], ["شيل أول عنصر من queue بـ Dequeue واطبعه.", "Remove and print the first item from queue using Dequeue."], array + "\nvar queue = new Queue<int>(values);", show("queue.Dequeue()"), [["4 8 2", 4], ["9 3", 9]]],
      ["undo-stack-top", ["ارجع آخر خطوة من المكدّس", "Undo the last action on a stack"], ["شيل آخر عنصر اتضاف إلى history بـ Pop واطبعه.", "Remove and print the most recently pushed item using Pop."], array + "\nvar history = new Stack<int>(values);", show("history.Pop()"), [["4 8 2", 2], ["5 3", 3]]]
    ]
  },
  {
    topic: "csharp-models", level: "intermediate",
    focus: ["مسؤولية واضحة لدالة أو كائن", "A clear responsibility for a function or object"],
    hint: ["اقرأ التوقيع وحدّد المدخل والقيمة الراجعة قبل تكملة الجسم.", "Read the signature and identify the input and return value before completing the body."],
    detail: ["الكود المحيط بيعمل الاستدعاء. ركّز على الجزء الناقص في الدالة أو الكائن.", "The context handles the call. Focus on the missing part of the function or object."],
    drills: [
      ["shipping-method", ["حط حساب الشحن في دالة", "Put delivery pricing in a function"], ["كمّل جسم Fee. الشحن 20 لو subtotal أقل من 100 وإلا صفر.", "Complete Fee: shipping is 20 below a subtotal of 100, or zero otherwise."], integer + "\nConsole.WriteLine(Fee(n));\nstatic int Fee(int subtotal) { {{edit}} }", "return subtotal < 100 ? 20 : 0;", [["99", 20], ["100", 0]]],
      ["area-return", ["ارجع مساحة من دالة بدل الطباعة فيها", "Return an area from a function"], ["كمّل جسم Area بإرجاع حاصل ضرب width وheight.", "Complete Area by returning width times height."], numberPair + "\nConsole.WriteLine(Area(a, b));\nstatic int Area(int width, int height) { {{edit}} }", "return width * height;", [["3\n5", 15], ["0\n8", 0]]],
      ["optional-suffix", ["استعمل قيمة افتراضية لمعامل", "Use a default parameter value"], ["استدعِ Label مع text فقط واطبع الناتج.", "Call Label with text only and print the result."], text + '\nstatic string Label(string value, string suffix = "!") => value + suffix;\n{{edit}}', show("Label(text)"), [["Hi", "Hi!"], ["Ready", "Ready!"]]],
      ["tuple-return", ["رجّع نتيجتين من دالة", "Return two results from a function"], ["في Bounds ارجع (الأقل، الأكبر) من x وy.", "Return the smaller and larger values of x and y as a tuple."], numberPair + '\nvar (low, high) = Bounds(a, b);\nConsole.WriteLine($"{low},{high}");\nstatic (int, int) Bounds(int x, int y) { {{edit}} }', "return (Math.Min(x, y), Math.Max(x, y));", [["9\n2", "2,9"], ["4\n4", "4,4"]]],
      ["constructor-name", ["ابدأ كائن باسم المتدرّب", "Initialize an object with the learner’s name"], ["في الباني خزّن name في الخاصية Name.", "In the constructor, assign name to the Name property."], text + "\nConsole.WriteLine(new Learner(text).Name);\nclass Learner { public string Name { get; } public Learner(string name) { {{edit}} } }", "Name = name;", [["Mariam", "Mariam"], ["Ali", "Ali"]]],
      ["property-from-balance", ["حوّل الرصيد لخاصية حالة", "Derive a status property from a balance"], ["كمّل جسم HasFunds بحيث يعتمد على Balance الأكبر من صفر.", "Complete HasFunds to check whether Balance is above zero."], integer + "\nConsole.WriteLine(new Wallet(n).HasFunds);\nrecord Wallet(int Balance) { public bool HasFunds { get { {{edit}} } } }", "return Balance > 0;", [["2", "True"], ["0", "False"]]],
      ["protect-stock", ["امنع نزول المخزون تحت الصفر", "Prevent stock from becoming negative"], ["في Take، اطرح amount لو موجب وأقل من أو يساوي Stock.", "In Take, subtract amount only when positive and no greater than Stock."], numberPair + "\nvar item = new Item(a); item.Take(b); Console.WriteLine(item.Stock);\nclass Item(int initial) { public int Stock { get; private set; } = initial; public void Take(int amount) { {{edit}} } }", "if (amount > 0 && amount <= Stock) Stock -= amount;", [["9\n4", 5], ["5\n9", 5], ["5\n-1", 5]]],
      ["override-description", ["وصّف كائنًا حسب نوعه الفعلي", "Describe an object through its actual type"], ["كمّل جسم override في Ticket. ارجع النص Ticket ومسافة ثم number.", "Complete Ticket’s override. Return Ticket, a space, and number."], integer + '\nPass pass = new Ticket(n); Console.WriteLine(pass.Describe());\nabstract class Pass { public abstract string Describe(); }\nclass Ticket(int number) : Pass { public override string Describe() { {{edit}} } }', 'return $"Ticket {number}";', [["3", "Ticket 3"], ["11", "Ticket 11"]]],
      ["record-with-expression", ["انسخ Record مع تغيير الاسم", "Copy a record with one changed field"], ["انسخ profile بـ with. خلى Name = text واطبع الاسم من النسخة.", "Use with to copy profile with Name set to text, then print the copy’s Name."], text + '\nvar profile = new Profile("Guest", 1);\n{{edit}}\nrecord Profile(string Name, int Level);', "var updated = profile with { Name = text };\nConsole.WriteLine(updated.Name);", [["Nour", "Nour"], ["Hana", "Hana"]]]
    ]
  },
  {
    topic: "csharp-linq", level: "advanced",
    focus: ["خطوة في تحويل مجموعة باستخدام LINQ", "A collection transformation with LINQ"],
    hint: ["حدّد هل محتاج تختار صفوف، تغيّر شكلها، أو تلخّصها.", "Decide whether to filter, project, or summarize the collection."],
    detail: ["اكتب شرطًا أو تعبيرًا قصيرًا لكل عنصر. افحص تأثيره على أول عنصرين.", "Use a short predicate or expression per item. Check it against the first two inputs."],
    drills: [
      ["where-positive", ["صفّي الأرقام الموجبة", "Filter positive numbers"], ["اعرض الموجب فقط بـ Where وافصل الأرقام بفاصلة.", "Use Where to print positive values separated by commas."], array, lines("values.Where(value => value > 0)"), [["1 -2 3", "1,3"], ["0 -1", ""]]],
      ["select-square", ["حوّل كل رقم لمربّعه", "Project each number to its square"], ["استخدم Select واطبع المربعات بفواصل.", "Use Select to print squares separated by commas."], array, lines("values.Select(value => value * value)"), [["2 3", "4,9"], ["-4 5", "16,25"]]],
      ["top-two-values", ["أكبر قيمتين بالترتيب", "Take the two highest values"], ["رتّب تنازلي وخد أول عنصرين. اطبع الناتج بفواصل.", "Sort descending and take two values, then print them with commas."], array, lines("values.OrderByDescending(value => value).Take(2)"), [["6 2 9 1", "9,6"], ["5", "5"]]],
      ["any-negative", ["هل فيه أي قيمة سالبة؟", "Check if any value is negative"], ["استخدم Any واطبع True لو فيه عدد سالب.", "Use Any to print True if a negative value exists."], array, show("values.Any(value => value < 0)"), [["0 2", "False"], ["-1 3", "True"]]],
      ["all-in-range", ["اتأكد إن كل القيم فوق الصفر", "Check that all values are positive"], ["استخدم All لاختبار كل قيمة، واطبع الناتج.", "Use All to test every value and print the result."], array, show("values.All(value => value > 0)"), [["2 5", "True"], ["2 0", "False"]]],
      ["first-or-fallback", ["أول رقم أكبر من عشرة أو بديل", "Find the first value above ten with a fallback"], ["اطبع أول رقم أكبر من 10 باستخدام FirstOrDefault. خلي البديل -1.", "Print the first value above 10 with FirstOrDefault and a fallback of -1."], array, show("values.FirstOrDefault(value => value > 10, -1)"), [["8 11 15", 11], ["2 10", -1]]],
      ["group-by-length", ["عدّ الكلمات حسب الطول", "Count words grouped by length"], ["جمّع words حسب Length، رتّب الطول تصاعدي واطبع كل طول وعدده بصيغة length:count وبفواصل.", "Group words by Length; sort lengths ascending and print length:count pairs separated by commas."], words, lines('words.GroupBy(word => word.Length).OrderBy(group => group.Key).Select(group => $"{group.Key}:{group.Count()}")'), [["a bb cc d", "1:2,2:2"], ["aa bbb c", "1:1,2:1,3:1"]]],
      ["deduplicate-and-order", ["شيل التكرار ورتّب أسماء", "Deduplicate and order names"], ["استخدم Distinct وOrderBy لترتيب الكلمات الفريدة. اطبعهم بفواصل.", "Use Distinct and OrderBy to print unique words sorted and separated by commas."], words, lines("words.Distinct().OrderBy(word => word)"), [["tea bag tea", "bag,tea"], ["red blue", "blue,red"]]],
      ["page-of-results", ["اختار صفحة من العناصر", "Take a page of results"], ["سيب أول عنصرين واطبع الاتنين اللي بعدهم بفواصل.", "Skip two items and print the next two separated by commas."], array, lines("values.Skip(2).Take(2)"), [["5 6 7 8 9", "7,8"], ["9 7 5", "5"]]]
    ]
  },
  {
    topic: "csharp-algorithms", level: "advanced",
    focus: ["حالة تتغيّر مع كل خطوة في الخوارزمية", "State that changes on each algorithm step"],
    hint: ["ارسم القيم قبل أول خطوة وبعدها. حدّد إيه اللي لازم يفضل محفوظ.", "Trace the values before and after the first step. Identify what has to be preserved."],
    detail: ["اختبر فكرتك مع أقصر مدخل ومع حالة فيها تكرار أو قيمة عند الحد.", "Test the approach on a minimal input and a boundary or repeated value."],
    drills: [
      ["running-largest", ["تتبّع أكبر رقم لحد دلوقتي", "Track the running maximum"], ["حدّث largest بحلقة لو لقيت رقم أكبر.", "Use a loop to update largest when a larger value appears."], array + "\nint largest = values[0];\n{{edit}}\nConsole.WriteLine(largest);", "foreach (int value in values) if (value > largest) largest = value;", [["-5 -2 -4", -2], ["1 11 3", 11]]],
      ["collect-frequency", ["احسب تكرار رقم باستخدام قاموس", "Count occurrences with a dictionary"], ["املأ counts بتكرار كل قيمة. الطباعة بتطلب عدد مرات ظهور 4.", "Fill counts with each value’s frequency. The prepared output prints the count of 4."], array + "\nvar counts = new Dictionary<int,int>();\n{{edit}}\nConsole.WriteLine(counts.GetValueOrDefault(4));", "foreach (int value in values) counts[value] = counts.GetValueOrDefault(value) + 1;", [["4 3 4 4", 3], ["9 2", 0]]],
      ["reverse-two-pointers", ["اعكس مصفوفة بمؤشرين", "Reverse an array with two pointers"], ["بدّل العنصرين على الطرفين وحرّك المؤشرين للداخل لحد ما يتقابلوا.", "Swap the two ends and move both pointers inward until they meet."], array + '\n{{edit}}\nConsole.WriteLine(string.Join(",", values));', "for (int left = 0, right = values.Length - 1; left < right; left++, right--)\n    (values[left], values[right]) = (values[right], values[left]);", [["1 2 3 4", "4,3,2,1"], ["9 2 7", "7,2,9"]]],
      ["balanced-parens", ["اتأكد من توازن الأقواس", "Check balanced parentheses"], ["اطبع True لو كل قوس فتح له قفل بعده، باستخدام depth وvalid.", "Print True for balanced parentheses using depth and valid."], text + "\nint depth = 0; bool valid = true;\n{{edit}}\nConsole.WriteLine(valid && depth == 0);", "foreach (char c in text) { depth += c == '(' ? 1 : -1; if (depth < 0) { valid = false; break; } }", [["(())()", "True"], [")(", "False"], ["(()", "False"]]],
      ["binary-search", ["دوّر على عنصر في قائمة مرتبة", "Search an ordered array"], ["الهدف 7. حدّث found بالفهـرس أو سيبه -1. ضيّق المجال باستخدام المنتصف.", "Find 7 using the midpoint to narrow the range. Set found to its index or leave -1."], array + "\nint lo = 0, hi = values.Length - 1, found = -1;\n{{edit}}\nConsole.WriteLine(found);", "while (lo <= hi) { int mid = lo + (hi - lo) / 2; if (values[mid] == 7) { found = mid; break; } if (values[mid] < 7) lo = mid + 1; else hi = mid - 1; }", [["1 3 7 9", 2], ["2 5 11", -1]]],
      ["bubble-first-pass", ["نفّذ أول مرور في Bubble Sort", "Perform the first bubble sort pass"], ["امشِ على الأزواج المتجاورة وبدّل لو الأول أكبر. نفّذ مرور واحد.", "Scan adjacent pairs, swapping if the first is larger. Perform one pass."], array + '\n{{edit}}\nConsole.WriteLine(string.Join(",", values));', "for (int i = 0; i < values.Length - 1; i++) if (values[i] > values[i + 1]) (values[i], values[i + 1]) = (values[i + 1], values[i]);", [["9 4 1", "4,1,9"], ["2 1 5", "1,2,5"]]],
      ["fibonacci-pair", ["احسب Fibonacci بتتبّع رقمين", "Compute Fibonacci by tracking two values"], ["ابدأ من F(0)=0 وF(1)=1. حدّث a وb عدد n مرة عشان a تبقى F(n).", "Start with F(0)=0 and F(1)=1. Update a and b n times so a is F(n)."], integer + "\nint a = 0, b = 1;\n{{edit}}\nConsole.WriteLine(a);", "for (int i = 0; i < n; i++) (a, b) = (b, a + b);", [["7", 13], ["0", 0]]],
      ["visit-linked-nodes", ["اتتبّع Nodes من غير ما تفقد أولهم", "Traverse linked nodes without losing the head"], ["ابدأ من head. اطبع Value لكل عقدة وانتقل إلى Next لحد null.", "Start at head. Print each node’s Value and follow Next until null."], numberPair + "\nvar head = new Node(a, new Node(b, null));\n{{edit}}\nrecord Node(int Value, Node? Next);", "for (Node? current = head; current != null; current = current.Next) Console.WriteLine(current.Value);", [["4\n8", "4\n8"], ["1\n0", "1\n0"]]],
      ["breadth-first-levels", ["اعرض قيم شجرة بالترتيب العرضي", "Visit a tree in breadth-first order"], ["ابدأ بـ queue الجاهزة. اطبع القيمة خارج الطابور، وبعدها ضيف الابن الشمال ثم اليمين لو موجودين.", "Use the prepared queue. Dequeue and print the value, then enqueue non-null left and right children in order."], numberPair + "\nvar root = new Cell(a, new Cell(b, null, null), new Cell(a + b, null, null));\nvar queue = new Queue<Cell>(); queue.Enqueue(root);\n{{edit}}\nrecord Cell(int Value, Cell? Left, Cell? Right);", "while (queue.Count > 0) { var cell = queue.Dequeue(); Console.WriteLine(cell.Value); if (cell.Left != null) queue.Enqueue(cell.Left); if (cell.Right != null) queue.Enqueue(cell.Right); }", [["3\n4", "3\n4\n7"], [["-1", "2"].join("\n"), "-1\n2\n1"]]]
    ]
  }
];

function createLab({ topic, level, focus, hint, detail }, [id, title, goal, context, example, samples]) {
  const cases = samples.map(([input, output]) => ({ input, output: String(output) }));
  const expected = cases[0].output.replace(/\n/g, " → ") || "∅";
  const another = cases.find(sample => sample.output !== cases[0].output);
  const other = another?.output.replace(/\n/g, " → ") || (expected === "∅" ? "0" : "∅");
  const template = context.includes("{{edit}}") ? context : context + "\n{{edit}}";
  return shortPractice({
    id: "cs-" + id, topic, level, title, goal,
    sketch: [["مدخل التجربة", "Sample input"], focus, ["الناتج في الشاشة", "Console output"]],
    plan: [
      ["إيه اللي هتطبّقه على المدخل في التمرين ده؟", "What are you applying to the input?"],
      focus, ["طباعة المدخل زي ما وصل من غير أي خطوة", "Print the input unchanged"]
    ],
    step: { kind: "csharp", template, example, cases, hint, detailHint: detail },
    review: [
      ["إيه الناتج مع أول مدخل في التمرين؟", "What did the first test input produce?"],
      sameText(expected), sameText(other)
    ]
  });
}

export const expandedCsharpLabs = topics.flatMap(topic => topic.drills.map(drill => createLab(topic, drill)));
