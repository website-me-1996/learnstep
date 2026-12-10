import { sameText, shortPractice } from "./practice-exercise.js";

const htmlDrills = [
  ["heading", ["العنوان الرئيسي", "Write a page heading"], ['اكتب عنوان h1 نصه "Workshop".', 'Write an h1 containing "Workshop".'], "<h1>Workshop</h1>"],
  ["paragraph", ["فقرة افتتاحية", "Write an opening paragraph"], ['اكتب فقرة p فيها "Meet us at noon.".', 'Write a p paragraph containing "Meet us at noon.".'], "<p>Meet us at noon.</p>"],
  ["action-link", ["رابط التفاصيل", "Link to page details"], ['اكتب رابط a نصّه "Details" وhref يساوي "#details".', 'Write an a link labeled "Details" with href="#details".'], '<a href="#details">Details</a>', '<p id="details">Doors open at noon.</p>'],
  ["action-button", ["زر معاينة في نموذج", "Add a preview button"], ['اكتب زر button نصّه "Preview" ونوعه button.', 'Write a button labeled "Preview" with type="button".'], '<button type="button">Preview</button>'],
  ["important-word", ["كلمة لها أهمية", "Mark an important word"], ['حط "Friday" بين وسمي strong.', 'Wrap "Friday" in strong tags.'], "<strong>Friday</strong>", "The deadline is "],
  ["stress-word", ["اضبط تشديد الجملة", "Stress a word in a sentence"], ['استخدم em لتشديد "today".', 'Use em to stress "today".'], "<em>today</em>", "Reserve your seat "],
  ["ordered-steps", ["قائمة تعليمات بالترتيب", "List instructions in order"], ['اكتب ol فيها li للنص "Sign in" ثم li للنص "Book".', 'Write an ol with an li for "Sign in" and a second li for "Book".'], "<ol><li>Sign in</li><li>Book</li></ol>"],
  ["unordered-items", ["قائمة أدوات الورشة", "List workshop materials"], ['اكتب ul فيها عنصرين li، الأول "Pen" والتاني "Notebook".', 'Write a ul with li children "Pen" and "Notebook", in that order.'], "<ul><li>Pen</li><li>Notebook</li></ul>"],
  ["definition-list", ["مصطلح ومعناه", "Present a term and its definition"], ['اكتب dl فيها dt بالنص "CSS" وdd بالنص "Styles a page.".', 'Write a dl with dt "CSS" followed by dd "Styles a page.".'], "<dl><dt>CSS</dt><dd>Styles a page.</dd></dl>"],
  ["article", ["خبر مستقل", "Mark an independent news item"], ['اكتب article فيه h2 بعنوان "News" وبعده p بالنص "Doors open.".', 'Write an article containing an h2 "News" followed by a p "Doors open.".'], "<article><h2>News</h2><p>Doors open.</p></article>"],
  ["section", ["قسم له عنوان", "Create a section with a heading"], ['اكتب section فيه h2 بعنوان "Agenda" ثم p بالنص "First talk at noon.".', 'Write a section with an h2 "Agenda" then a p "First talk at noon.".'], "<section><h2>Agenda</h2><p>First talk at noon.</p></section>"],
  ["field-label", ["تسمية مرتبطة بحقل", "Associate a label with a field"], ['اكتب label بالنص "Name" واستخدم for للربط بالحقل guest.', 'Write a label "Name" whose for attribute points to guest.'], '<label for="guest">Name</label>', '<input id="guest">'],
  ["email-input", ["حقل بريد إجباري", "Require an email field"], ['اكتب input بـ id وname يساويان email، type يساوي email، والخاصية required.', 'Write an input with id and name "email", type="email", and required.'], '<input id="email" name="email" type="email" required>', '<label for="email">Email</label>'],
  ["number-min", ["حد أدنى للعدد", "Set a minimum for a number field"], ['اكتب input بـ id يساوي quantity ونوع number. خلي min وvalue يساويان 1.', 'Write an input with id="quantity", type="number", min="1", and value="1".'], '<input id="quantity" type="number" min="1" value="1">', '<label for="quantity">Quantity</label>'],
  ["navigation", ["اسم لمجموعة التنقّل", "Name a navigation landmark"], ['اكتب nav باسم "Workshop" في aria-label، وجوّاه رابط "Details" إلى "#details".', 'Write a nav with aria-label="Workshop" containing a "Details" link to "#details".'], '<nav aria-label="Workshop"><a href="#details">Details</a></nav>', '<p id="details">First session</p>'],
  ["table-header", ["عنوان لعمود السعر", "Mark the price column header"], ['اكتب th بنص "Price" وscope يساوي col.', 'Write a th with text "Price" and scope="col".'], '<th scope="col">Price</th>'],
  ["native-disclosure", ["إظهار التفاصيل عند الضغط", "Reveal details on demand"], ['اكتب details فيه summary بالنص "When?" وبعده p بالنص "At noon.".', 'Write details with summary "When?" followed by a p containing "At noon.".'], "<details><summary>When?</summary><p>At noon.</p></details>"],
  ["readable-date", ["تاريخ يفهمه المتصفّح", "Write a machine-readable date"], ['اكتب time بالنص "15 December"، وdatetime قيمته "2026-12-15".', 'Write time with text "15 December" and datetime="2026-12-15".'], '<time datetime="2026-12-15">15 December</time>'],
  ["progress-bar", ["تقدّم ثلاثة من خمسة", "Represent progress of three out of five"], ['اكتب progress بقيمة value 3 وmax 5 والنص "3 of 5".', 'Write progress with value="3", max="5", and fallback text "3 of 5".'], '<progress value="3" max="5">3 of 5</progress>'],
  ["suggestions", ["اختيارات مقترحة لحقل قابل للكتابة", "Suggest values for a text field"], ['اكتب datalist بالمعرّف cities وفيه option بقيمة Cairo ثم option بقيمة Giza. سيب نصهم الداخلي فاضي.', 'Write a datalist with id="cities" and two empty-text options whose values are Cairo then Giza.'], '<datalist id="cities"><option value="Cairo"></option><option value="Giza"></option></datalist>', '<label for="city">City</label><input id="city" list="cities">']
];

const card = '<div class="target">Workshop</div><div class="next">Next card</div>';
const cards = '<div class="target"><span>Design</span><span>Code</span><span>Ship</span></div>';
const copy = '<p class="target">A short paragraph is easier to read when the spacing and width match the content.</p>';
const layouts = {
  box: [card, ".target,.next { width: 170px; padding: 5px; background: #d7ecd8; }"],
  paragraph: [copy, ".target { max-width: 380px; background: #e7f1e7; line-height: 1.2; }"],
  flex: [cards, ".target { display: flex; background: #edf6ed; } .target span { background: #bdddc3; padding: 6px; }"],
  stack: [cards, ".target span { display: block; background: #bdddc3; padding: 6px; }"],
  grid: [cards, ".target { display: grid; gap: 5px; } .target span { background: #c1e4c7; padding: 6px; }"],
  tall: ['<div class="target"><span>Short</span><span>Tall<br>card</span></div>', ".target { display: flex; align-items: start; gap: 8px; } .target span { background: #c1e4c7; padding: 8px; }"],
  narrow: [cards, ".target { width: 150px; display: flex; gap: 5px; } .target span { flex: 0 0 58px; background: #c1e4c7; padding: 5px; }"],
  overflow: ['<p class="target">Confirmation and registration information</p>', ".target { width: 150px; white-space: nowrap; overflow: hidden; background: #c1e4c7; }"],
  long: ['<div class="target">workshop-registration-identifier</div>', ".target { width: 115px; background: #d7ecd8; }"],
  sticky: ['<div class="scroll"><header class="target">Agenda</header><p>Welcome</p><p>Workshop</p><p>Practice</p><p>Review</p></div>', ".scroll { height: 90px; overflow: auto; } .target { top: 0; background: #c1e4c7; }"],
  span: ['<div class="columns"><header class="target">Agenda</header><span>Design</span><span>Code</span></div>', ".columns { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; } .columns>* { padding: 6px; background: #c1e4c7; }"]
};

const cssDrills = [
  ["padding", ["فراغ جوّه البطاقة", "Space inside a card"], "padding", "16px", "box", ["النص يبعد عن الحافة", "The text moves away from the edge"]],
  ["margin", ["فراغ برّه البطاقة", "Space outside a card"], "margin-block-end", "12px", "box", ["البطاقة التالية تبعد", "The next card moves farther away"]],
  ["border", ["حد مرئي للبطاقة", "Give a card a visible border"], "border", "2px solid teal", "box", ["يظهر خط على الحافة", "A line appears around the edges"]],
  ["border-radius", ["أركان دائرية", "Round the corners"], "border-radius", "12px", "box", ["يتغيّر شكل الركن", "The corner shape changes"]],
  ["text-align", ["وسّط الفقرة", "Center paragraph text"], "text-align", "center", "paragraph", ["النص يتوسّط العرض", "Text is horizontally centered"]],
  ["max-width", ["امنع السطر من الطول الزائد", "Limit the line length"], "max-width", "25ch", "paragraph", ["السطر يلتفّ أسرع", "The paragraph wraps sooner"]],
  ["line-height", ["وسّع المسافة بين السطور", "Add space between lines"], "line-height", "1.8", "paragraph", ["السطور تبعد عن بعض", "The baselines grow farther apart"]],
  ["font-weight", ["زود سماكة الخط", "Increase font weight"], "font-weight", "700", "paragraph", ["الحروف تبان أتقل", "The letters look heavier"]],
  ["flex-display", ["اعرض العناصر في صف", "Place items in one row"], "display", "flex", "stack", ["العناصر تظهر جنب بعض", "Items appear side by side"]],
  ["flex-gap", ["افصل بين عناصر الصف", "Set space between row items"], "gap", "10px", "flex", ["الفراغ يظهر بين العناصر", "Spacing appears between the items"]],
  ["flex-justify", ["وزّع العناصر ناحية الطرفين", "Distribute row items to the edges"], "justify-content", "space-between", "flex", ["أول وآخر عنصر يوصلوا للطرفين", "The first and last items reach the edges"]],
  ["flex-align", ["ساوِ مراكز العناصر رأسيًا", "Align items at their vertical centers"], "align-items", "center", "tall", ["العناصر المختلفة في الطول تتوسّط", "Items of different heights share a center"]],
  ["flex-wrap", ["لفّ العناصر لما المساحة تضيق", "Wrap items when space runs out"], "flex-wrap", "wrap", "narrow", ["عنصر ينتقل لسطر تاني", "An item moves to the next line"]],
  ["grid-columns", ["شبكة بعمودين", "Build a two-column grid"], "grid-template-columns", "1fr 1fr", "grid", ["تظهر مساحة لعنصرين في نفس الصف", "Two items fit in the first row"]],
  ["grid-align", ["وسّط المحتوى في كل خلية", "Center each grid item"], "justify-items", "center", "grid", ["كل عنصر يبقى في وسط خليته أفقيًا", "Each item is horizontally centered in its cell"]],
  ["text-overflow", ["اختصر النص المقطوع بنقط", "Show an ellipsis on clipped text"], "text-overflow", "ellipsis", "overflow", ["النص المقطوع ينتهي بعلامة …", "Clipped text ends in an ellipsis"]],
  ["grid-span", ["خلّي عنوان الشبكة بعرض صف كامل", "Span a heading across both columns"], "grid-column", "1 / -1", "span", ["العنوان يمتد على العمودين", "The heading spans both columns"]],
  ["adaptive-grid", ["أعمدة بتتكيّف مع المساحة", "Fit columns to the available space"], "grid-template-columns", "repeat(auto-fit, minmax(90px, 1fr))", "grid", ["عدد الأعمدة يتبع العرض المتاح", "The available width determines the column count"]],
  ["sticky-bar", ["ثبّت عنوان منطقة التمرير", "Keep a heading visible while scrolling"], "position", "sticky", "sticky", ["العنوان يفضل ظاهر وإنت بتمرّر داخل المنطقة", "The heading stays visible when you scroll inside the area"]],
  ["clamp-width", ["عرض مرن بين حدين", "Give a box a bounded flexible width"], "width", "clamp(120px, 60%, 260px)", "box", ["العرض يتغيّر داخل الحدّين", "Width responds within the bounds"]],
  ["aspect-ratio", ["نسبة أبعاد ثابتة للبطاقة", "Keep a constant aspect ratio"], "aspect-ratio", "16 / 9", "box", ["الارتفاع يتبع عرض البطاقة", "Height is derived from width"]],
  ["overflow-wrap", ["لف كلمة طويلة", "Wrap long text within the container"], "overflow-wrap", "anywhere", "long", ["النص الطويل يفضل جوّه الصندوق", "The long token stays inside the box"]]
];

const jsDrills = [
  ["show-message", ["اعرض رسالة من متغيّر", "Display a message from a variable"], ["حط message في نص output.", "Set the text of output to message."], 'const message = "Welcome";', "output.textContent = message;", "Welcome"],
  ["add-prices", ["اجمع سعرين", "Add two prices"], ["اعرض first + second في output.", "Display first + second in output."], "const first = 35, second = 25;", "output.textContent = first + second;", "60"],
  ["convert-input", ["حوّل النص لرقم قبل الحساب", "Convert text to a number first"], ["حوّل raw بـ Number، وزوّد 2، واعرض الناتج.", "Convert raw with Number, add 2, and display the result."], 'const raw = "3";', "output.textContent = Number(raw) + 2;", "5"],
  ["seat-count", ["احسب الأماكن الباقية", "Calculate remaining seats"], ["اعرض الفرق بين capacity وtaken.", "Display capacity minus taken."], "const capacity = 20, taken = 13;", "output.textContent = capacity - taken;", "7"],
  ["line-total", ["اضرب العدد في سعر الوحدة", "Multiply quantity by unit price"], ["اعرض unit مضروبًا في quantity.", "Display unit times quantity."], "const unit = 12, quantity = 3;", "output.textContent = unit * quantity;", "36"],
  ["stock-branch", ["اعرض حالة المخزون", "Display stock availability"], ['بتعبير شرطي، اعرض "Available" لو stock أكبر من 0 وإلا "Sold out".', 'Use a ternary to display "Available" if stock > 0, or "Sold out".'], "const stock = 0;", 'output.textContent = stock > 0 ? "Available" : "Sold out";', "Sold out"],
  ["trim-search", ["شيل الفراغات من البحث", "Trim search text"], ["اعرض search بعد trim.", "Show search after trim."], 'const search = "  JavaScript  ";', "output.textContent = search.trim();", "JavaScript"],
  ["first-item", ["اقرأ أول عنصر", "Read the first array item"], ["اعرض tasks في الفهرس صفر.", "Show tasks at index zero."], 'const tasks = ["Read", "Try", "Review"];', "output.textContent = tasks[0];", "Read"],
  ["last-item", ["اقرأ آخر عنصر باستخدام الطول", "Find the last item using length"], ["احسب فهرس آخر عنصر بـ length واعرضه.", "Use length to display the last item."], 'const tasks = ["Read", "Try", "Review"];', "output.textContent = tasks[tasks.length - 1];", "Review"],
  ["object-field", ["اقرأ خاصية في كائن", "Read an object property"], ["اعرض الاسم الموجودة في product.name.", "Show the name property of product."], 'const product = { name: "Notebook", price: 35 };', "output.textContent = product.name;", "Notebook"],
  ["call-function", ["مرّر قيمة لدالة", "Pass a value to a function"], ["استدعِ double مع 6 واعرض الناتج.", "Display the result of double called with 6."], "const double = value => value * 2;", "output.textContent = double(6);", "12"],
  ["count-clicks", ["اربط زرًا بعدّاد", "Connect a button to a counter"], ["اربط click على button بدالة سهمية تزود count بـ ++count وتحط الناتج في output.textContent.", "Attach a click listener to button using an arrow function. Set output.textContent to ++count."], "let count = 0;", 'button.addEventListener("click", () => { output.textContent = ++count; });', "1", "button"],
  ["copy-field", ["اعرض اللي اتكتب في الحقل", "Display the current field value"], ["اربط click على button بدالة سهمية تنقل field.value إلى output.textContent.", "Use a click listener with an arrow function to set output.textContent to field.value."], 'const field = document.querySelector("input");', 'button.addEventListener("click", () => { output.textContent = field.value; });', "Hello", "input"],
  ["find-by-id", ["البحث بمعرّف", "Look up an object by ID"], ["استخدم find مع item => item.id === 2 ثم اعرض name.", "Use find with item => item.id === 2 and display name."], 'const items = [{id: 1, name: "Pen"}, {id: 2, name: "Bag"}];', "output.textContent = items.find(item => item.id === 2).name;", "Bag"],
  ["object-destructure", ["استخرج السعر من كائن", "Extract a price by destructuring"], ["استخرج price من item بـ const destructuring ثم اعرضه.", "Destructure price from item with const, then show it."], "const item = { price: 25 };", "const { price } = item;\noutput.textContent = price;", "25"],
  ["map-values", ["ضاعف كل رقم في قائمة", "Double every number in a list"], ["استخدم values.map بدالة value => value * 2 واعرضهم بفاصلة ومسافة.", "Use values.map with value => value * 2, then display them separated by comma-space."], "const values = [3, 5, 8];", 'output.textContent = values.map(value => value * 2).join(", ");', "6, 10, 16"],
  ["filter-available", ["اعرض الكميات المتاحة بس", "Keep positive quantities only"], ["صفّي counts بشرط count > 0. اعرض الناتج بفاصلة ومسافة.", "Filter counts with count => count > 0 and display with comma-space separators."], "const counts = [0, 3, 0, 2];", 'output.textContent = counts.filter(count => count > 0).join(", ");', "3, 2"],
  ["sum-with-reduce", ["اجمع ساعات الحضور", "Sum hours with reduce"], ["استخدم reduce بمعاملين sum وvalue وبداية صفر، واعرض المجموع.", "Use reduce with parameters sum and value and initial value zero, then display the sum."], "const hours = [2, 3, 4];", "output.textContent = hours.reduce((sum, value) => sum + value, 0);", "9"],
  ["nullish-fallback", ["بديل لو الملف ناقص", "Provide a fallback for a missing profile"], ['باستخدام ?. و??، اعرض person.profile.name أو "Guest".', 'Use ?. and ?? to display person.profile.name or "Guest".'], "const person = { profile: null };", 'output.textContent = person.profile?.name ?? "Guest";', "Guest"],
  ["sorted-copy", ["رتّب نسخة من غير تعديل الأصل", "Sort a copy without mutating the original"], ["انسخ scores بـ spread ورتّبها بـ (a, b) => a - b واعرض بفاصلة ومسافة.", "Copy scores with spread, sort with (a, b) => a - b, and display with comma-space separators."], "const scores = [12, 2, 30];", 'output.textContent = [...scores].sort((a, b) => a - b).join(", ");', "2, 12, 30"],
  ["spread-merge", ["ادمج قائمتين مع الحفاظ عليهم", "Merge two arrays without modifying them"], ["ادمج a ثم b باستخدام spread، واعرض بفاصلة ومسافة.", "Merge a then b with spread and display with comma-space separators."], "const a = [1, 2], b = [6];", 'output.textContent = [...a, ...b].join(", ");', "1, 2, 6"],
  ["promise-then", ["اعرض قيمة Promise بعد الحل", "Display a resolved Promise value"], ["استخدم then ودالة سهمية بمعامل value تعرضه في output.", "Use then and an arrow callback with parameter value to display it."], 'const pending = Promise.resolve("Ready");', "pending.then(value => { output.textContent = value; });", "Ready"]
];

const levels = (index, beginner, intermediate) => index < beginner ? "beginner" : index < intermediate ? "intermediate" : "advanced";

function htmlLab([id, title, goal, canonical, context = ""], index) {
  const tag = canonical.match(/^<([a-z\d]+)/)[1];
  const startingMarkup = tag === "th"
    ? "<table><thead><tr>{{apply}}</tr></thead><tbody><tr><td>40</td></tr></tbody></table>"
    : context + "{{apply}}";
  return shortPractice({
    id: "html-" + id, topic: "html", level: levels(index, 8, 15), title, goal,
    sketch: [["هيكل الصفحة", "Page structure"], ["عنصر له وظيفة", "An element with a purpose"], ["المعاينة", "Preview"]],
    plan: [
      ["إيه اللي هنشتغل عليه؟", "What are we changing?"],
      ["معنى جزء من هيكل الصفحة", "The meaning of part of the page structure"],
      ["طريقة فرز البيانات", "How data is sorted"]
    ],
    step: {
      kind: "html", canonical,
      hint: ["ابدأ بوسم " + tag + " واضبط الخصائص من السؤال.", "Start with the " + tag + " tag and use the requested attributes."],
      detailHint: ["اكتب الخصائص جوّه وسم الفتح، والنص المطلوب في جسم العنصر.", "Place attributes in the opening tag and the requested text in the element’s body."]
    },
    review: [
      ["أنهي وسم مسؤول عن الوظيفة دي؟", "Which tag provides this behavior?"],
      sameText(tag), sameText(tag === "div" ? "span" : "div")
    ],
    web: { html: "<main>" + startingMarkup + "</main>", css: "", initialPreview: Boolean(context) }
  });
}

function cssLab([id, title, property, value, layout, outcome], index) {
  const [html, css] = layouts[layout];
  return shortPractice({
    id: "css-" + id, topic: "css", level: levels(index, 8, 16), title,
    goal: ["اكتب تصريح " + property + " بالقيمة " + value + " وقارن قبل وبعد.", "Set " + property + " to " + value + " and compare Before and After."],
    sketch: [["العناصر الحالية", "Existing elements"], ["تصريح CSS واحد", "One CSS declaration"], ["قبل وبعد", "Before and after"]],
    plan: [
      ["في الخطوة دي هتغيّر إيه؟", "What will this step change?"],
      ["عرض نفس العناصر", "Presentation of the same elements"], ["النص اللي داخلها", "The text inside those elements"]
    ],
    step: {
      kind: "css", property, allowed: [value], selector: ".target", example: property + ": " + value + ";",
      hint: ["الهدف هو .target في المعاينة.", "The target is .target in the preview."],
      detailHint: ["اكتب الخاصية، بعدها نقطتين، وبعدها القيمة المطلوبة بوحدتها.", "Write the property, a colon, and the requested value with any unit."],
      measure: { property, label: sameText(property) }
    },
    review: [
      ["إيه اللي تلاحظه بعد التشغيل؟", "What do you notice after applying the rule?"],
      outcome, ["النص نفسه اتبدّل", "The text content was replaced"]
    ],
    web: { html, css, initialPreview: true }
  });
}

function jsLab([id, title, goal, setup, canonical, output, interaction], index) {
  const controls = interaction === "input" ? '<label>Message <input value="Hello"></label>' : "";
  const button = interaction ? '<button type="button">Try</button>' : "";
  const script = 'const output = document.querySelector("#result");\n'
    + (interaction ? 'const button = document.querySelector("button");\n' : "") + setup + "\n{{apply}}";
  const lab = shortPractice({
    id: "js-" + id, topic: "javascript", level: levels(index, 8, 15), title, goal,
    sketch: [["قيم البداية", "Starting values"], ["تعليمة JavaScript", "One JavaScript action"], ["الناتج", "Result"]],
    plan: [
      ["فين هيظهر ناتج الخطوة؟", "Where will the result appear?"],
      ["العنصر output في المعاينة", "The output element in the preview"],
      ["ملف تنسيق الصفحة", "The stylesheet"]
    ],
    step: {
      kind: "js", canonical,
      previewExpected: interaction ? undefined : output,
      hint: ["بص على قيم المتغيّرات في الكود المحيط.", "Find the variable values in the surrounding code."],
      detailHint: interaction
        ? ["اربط حدث click واكتب تعديل output.textContent جوّه المعالج.", "Attach a click handler and update output.textContent inside it."]
        : ["كوّن التعبير على يمين output.textContent الأول.", "Build the expression on the right of output.textContent first."]
    },
    review: [
      ["إيه النص اللي ظهر بعد تشغيل الخطوة؟", "What text appeared after running the step?"],
      sameText(output), sameText("—")
    ],
    web: {
      html: controls + button + '<p id="result">—</p>', js: script, initialPreview: true,
      interaction: interaction ? { selector: "button", check: interaction === "input" ? "output.textContent === field.value" : "Number(output.textContent) > 0" } : undefined
    }
  });
  if (interaction) {
    lab.steps[2] = {
      id: "try", kind: "interact", title: ["جرّب الزر", "Try the button"],
      task: ["اضغط Try في المعاينة ولاحظ تغيّر النص.", "Press Try in the preview and watch the text change."]
    };
  }
  return lab;
}

export const expandedWebLabs = [...htmlDrills.map(htmlLab), ...cssDrills.map(cssLab), ...jsDrills.map(jsLab)];
