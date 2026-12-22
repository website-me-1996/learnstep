// @ts-nocheck — Verbatim practice content migrated from root.
import { sameText, shortPractice } from "./practice-exercise.ts";

const htmlDrills = [
  [
    "heading",
    ["العنوان الرئيسي", "Write a page heading"],
    ['اكتب عنصر h1 وبداخله النص "Workshop".', 'Write an h1 element containing "Workshop".'],
    "<h1>Workshop</h1>",
    "",
    ["العنوان الرئيسي للصفحة بيتكتب بوسم h1.", "The main page heading uses the h1 tag."],
    ["افتح <h1>، اكتب النص Workshop، واقفل بـ </h1>.", "Open <h1>, write Workshop, and close with </h1>."]
  ],
  [
    "paragraph",
    ["فقرة افتتاحية", "Write an opening paragraph"],
    ['اكتب فقرة p وبداخلها النص "Meet us at noon.".', 'Write a p element containing "Meet us at noon.".'],
    "<p>Meet us at noon.</p>",
    "",
    ["النص العادي والفقرات بتتحط داخل وسم p.", "Regular body text goes inside a p tag."],
    ["تأكد إن النقطة في آخر الجملة موجودة جوّه وسمي <p> و</p>.", "Keep the trailing period inside the <p> and </p> tags."]
  ],
  [
    "action-link",
    ["رابط التفاصيل", "Link to page details"],
    ['اكتب رابط a نصّه "Details" والخاصية href قيمتها "#details" للانتقال إلى الفقرة اللي تحت.', 'Write an a link labeled "Details" with href="#details" pointing to the paragraph below.'],
    '<a href="#details">Details</a>',
    '<p id="details">Doors open at noon.</p>',
    ["الرابط بيتعمل بوسم a ووجهة الانتقال بتتكتب في الخاصية href.", "A link uses the a tag and its destination goes in the href attribute."],
    ['حط href="#details" داخل وسم الفتح <a>، والنص Details قبل </a>.', 'Put href="#details" in the opening <a> tag and Details before </a>.']
  ],
  [
    "action-button",
    ["زر معاينة في نموذج", "Add a preview button"],
    ['اكتب زر button نصّه "Preview" ونوعه type="button".', 'Write a button labeled "Preview" with type="button".'],
    '<button type="button">Preview</button>',
    "",
    ['نوع button بيمنع الزر من إرسال النموذج تلقائيًا.', 'Setting type="button" keeps the button from submitting a form.'],
    ['اكتب type="button" جوّه وسم الفتح وحط النص Preview بين الوسمين.', 'Add type="button" to the opening tag and put Preview between the tags.']
  ],
  [
    "important-word",
    ["كلمة لها أهمية", "Mark an important word"],
    ['حط كلمة "Friday" بين وسمي strong علشان تبرز أهميتها في الجملة.', 'Wrap "Friday" in strong tags to mark its importance in the sentence.'],
    "<strong>Friday</strong>",
    "The deadline is ",
    ["لإبراز أهمية كلمة أو تاريخ بنستخدم وسم strong مش مجرد تنسيق.", "Use strong to convey semantic importance, not just visual boldness."],
    ["اكتب <strong>Friday</strong> فقط بدون ما تعيد كتابة الجملة اللي قبلها.", "Write only <strong>Friday</strong> without repeating the preceding sentence."]
  ],
  [
    "stress-word",
    ["اضبط تشديد الجملة", "Stress a word in a sentence"],
    ['استخدم وسم em لتشديد كلمة "today" في الجملة.', 'Use an em element to stress the word "today" in the sentence.'],
    "<em>today</em>",
    "Reserve your seat ",
    ["التشديد في نبرة الجملة بيتعمل بوسم em.", "Spoken emphasis on a word uses the em tag."],
    ["اكتب <em>today</em> فقط علشان تكمّل الجملة الجاهزة قبلها.", "Write only <em>today</em> to complete the existing sentence."]
  ],
  [
    "ordered-steps",
    ["قائمة تعليمات بالترتيب", "List instructions in order"],
    ['اكتب قائمة مرقّمة ol فيها عنصران li: الأول "Sign in" والتاني "Book".', 'Write an ordered ol list with two li items: "Sign in" then "Book".'],
    "<ol><li>Sign in</li><li>Book</li></ol>",
    "",
    ["لما الترتيب مهم، الحاوية بتكون ol مش ul.", "When step order matters, use ol instead of ul."],
    ["حط عنصرين <li> داخل <ol>...</ol> بنفس الترتيب المطلوب: Sign in ثم Book.", "Place both <li> elements inside <ol>...</ol> in order: Sign in then Book."]
  ],
  [
    "unordered-items",
    ["قائمة أدوات الورشة", "List workshop materials"],
    ['اكتب قائمة غير مرقّمة ul فيها عنصران li: الأول "Pen" والتاني "Notebook".', 'Write an unordered ul list with two li items: "Pen" then "Notebook".'],
    "<ul><li>Pen</li><li>Notebook</li></ul>",
    "",
    ["لما العناصر مالهاش ترتيب زمني، الحاوية بتكون ul.", "When items do not have a sequence, use ul."],
    ["حط <li>Pen</li> وبعده <li>Notebook</li> جوّه <ul>...</ul>.", "Place <li>Pen</li> then <li>Notebook</li> inside <ul>...</ul>."]
  ],
  [
    "definition-list",
    ["مصطلح ومعناه", "Present a term and its definition"],
    ['اكتب قائمة تعريفات dl فيها مصطلح dt نصّه "CSS" وبعده تعريف dd نصّه "Styles a page.".', 'Write a dl list with a dt term "CSS" followed by a dd definition "Styles a page.".'],
    "<dl><dt>CSS</dt><dd>Styles a page.</dd></dl>",
    "",
    ["قائمة التعريفات بتتكوّن من الحاوية dl وجواها dt للمصطلح وdd للشرح.", "A description list wraps dt (term) and dd (definition) inside dl."],
    ["تأكد إن النقطة موجودة في آخر النص جوّه <dd>Styles a page.</dd>.", "Keep the period at the end of <dd>Styles a page.</dd>."]
  ],
  [
    "article",
    ["خبر مستقل", "Mark an independent news item"],
    ['اكتب عنصر article فيه عنوان h2 نصّه "News" وبعده فقرة p نصّها "Doors open.".', 'Write an article containing an h2 "News" followed by a p "Doors open.".'],
    "<article><h2>News</h2><p>Doors open.</p></article>",
    "",
    ["المحتوى المستقل اللي ينفع يتقرأ لوحده (زي خبر أو مقال) بيتحط في article.", "Self-contained content like a news item belongs inside an article tag."],
    ["حط <h2>News</h2> وبعده <p>Doors open.</p> جوّه <article>...</article>.", "Nest <h2>News</h2> and <p>Doors open.</p> inside <article>...</article>."]
  ],
  [
    "section",
    ["قسم له عنوان", "Create a section with a heading"],
    ['اكتب عنصر section فيه عنوان h2 نصّه "Agenda" ثم فقرة p نصّها "First talk at noon.".', 'Write a section with an h2 "Agenda" then a p "First talk at noon.".'],
    "<section><h2>Agenda</h2><p>First talk at noon.</p></section>",
    "",
    ["تجميع أجزاء الصفحة تحت عنوان موضوعي واحد بيتعمل بـ section.", "Group related content under a heading with a section tag."],
    ["رتّب العناصر جوّه <section>: العنوان <h2>Agenda</h2> الأول وبعده الفقرة بالنقطة في آخرها.", "Order the children inside <section>: <h2>Agenda</h2> first, then the paragraph with its period."]
  ],
  [
    "field-label",
    ["تسمية مرتبطة بحقل", "Associate a label with a field"],
    ['اكتب عنصر label نصّه "Name" واربطه بالحقل الموجود id="guest" باستخدام الخاصية for.', 'Write a label "Name" and link it to the existing input id="guest" using the for attribute.'],
    '<label for="guest">Name</label>',
    '<input id="guest">',
    ["اربط التسمية بالحقل عبر مطابقة for مع id.", "Associate the label with the input by matching for to id."],
    ['اكتب for="guest" داخل وسم الفتح وحط Name بين <label> و</label>.', 'Put for="guest" in the opening tag and Name between <label> and </label>.']
  ],
  [
    "email-input",
    ["حقل بريد إجباري", "Require an email field"],
    ['اكتب عنصر input بـ id="email" وname="email" ونوع type="email" وأضف الخاصية required.', 'Write an input with id="email", name="email", type="email", and the required attribute.'],
    '<input id="email" name="email" type="email" required>',
    '<label for="email">Email</label>',
    ["عنصر input ذاتي الإغلاق وما لوش وسم قفل؛ حط كل الخصائص جوّه نفس الوسم.", "An input element is void (no closing tag), so place all attributes on that one tag."],
    ['تأكد من وجود الأربع خصائص: id="email" وname="email" وtype="email" وrequired.', 'Check that all four attributes are present: id="email", name="email", type="email", and required.']
  ],
  [
    "number-min",
    ["حد أدنى للعدد", "Set a minimum for a number field"],
    ['اكتب عنصر input بـ id="quantity" ونوع type="number" مع min="1" وvalue="1".', 'Write an input with id="quantity", type="number", min="1", and value="1".'],
    '<input id="quantity" type="number" min="1" value="1">',
    '<label for="quantity">Quantity</label>',
    ["type=\"number\" بيسمح بأرقام، وmin وvalue بيحددوا أقل رقم والقيمة الافتراضية.", "type=\"number\" configures numeric entry; min and value set the floor and starting value."],
    ["اكتب الخصائص الأربع في نفس وسم input وخلّي value وmin يساووا \"1\".", "Put all four attributes on the single input tag with both min and value set to \"1\"."]
  ],
  [
    "navigation",
    ["اسم لمجموعة التنقّل", "Name a navigation landmark"],
    ['اكتب عنصر nav باسم aria-label="Workshop"، وجوّاه رابط a نصّه "Details" يشير إلى "#details".', 'Write a nav with aria-label="Workshop" containing an a link labeled "Details" pointing to "#details".'],
    '<nav aria-label="Workshop"><a href="#details">Details</a></nav>',
    '<p id="details">First session</p>',
    ["aria-label بتدّي اسم مميّز لمنطقة التنقل علشان قارئات الشاشة تميّزها.", "aria-label names the navigation landmark for assistive technology."],
    ['حط aria-label="Workshop" على <nav>، وجوّاه <a href="#details">Details</a>.', 'Add aria-label="Workshop" on <nav> and nest <a href="#details">Details</a> inside.']
  ],
  [
    "table-header",
    ["عنوان لعمود السعر", "Mark the price column header"],
    ['اكتب خلية عنوان عمود th نصّها "Price" مع الخاصية scope="col".', 'Write a table header cell th containing "Price" with scope="col".'],
    '<th scope="col">Price</th>',
    "",
    ["عناوين الجدول بتتكتب بـ th بدل td، وscope=\"col\" بتقول إنها عنوان عمود.", "Table headers use th rather than td, and scope=\"col\" marks it as a column header."],
    ['اكتب <th scope="col">Price</th> فقط (الجدول والصف محيطين به جاهزين).', 'Write only <th scope="col">Price</th> (the surrounding table and row are already provided).']
  ],
  [
    "native-disclosure",
    ["إظهار التفاصيل عند الضغط", "Reveal details on demand"],
    ['اكتب عنصر details فيه عنوان قابل للضغط summary نصّه "When?" وبعده فقرة p نصّها "At noon.".', 'Write a details element containing a summary "When?" followed by a p "At noon.".'],
    "<details><summary>When?</summary><p>At noon.</p></details>",
    "",
    ["عنصر details بيبني صندوق قابل للفتح والإغلاق بدون أي JavaScript، وعنوانه summary.", "details builds a native expandable widget with zero JavaScript, titled by summary."],
    ["حط <summary>When?</summary> أولًا ثم <p>At noon.</p> داخل <details>...</details>.", "Put <summary>When?</summary> first, then <p>At noon.</p> inside <details>...</details>."]
  ],
  [
    "readable-date",
    ["تاريخ يفهمه المتصفّح", "Write a machine-readable date"],
    ['اكتب عنصر time بنص ظاهر "15 December" وخاصية datetime قيمتها "2026-12-15".', 'Write a time element displaying "15 December" with datetime="2026-12-15".'],
    '<time datetime="2026-12-15">15 December</time>',
    "",
    ["عنصر time بيعرض النص المفهوم للبشر، وخاصية datetime بتدي الصيغة القياسية للمتصفح.", "time shows human-readable text while datetime gives machines a standard ISO date."],
    ['حط datetime="2026-12-15" داخل وسم الفتح والنص 15 December بين الوسمين.', 'Put datetime="2026-12-15" in the opening tag and 15 December between the tags.']
  ],
  [
    "progress-bar",
    ["تقدّم ثلاثة من خمسة", "Represent progress of three out of five"],
    ['اكتب عنصر progress بـ value="3" وmax="5" والنص الاحتياطي "3 of 5".', 'Write a progress element with value="3", max="5", and fallback text "3 of 5".'],
    '<progress value="3" max="5">3 of 5</progress>',
    "",
    ["القيمة الحالية بتتكتب في value، والسقف الأقصى في max.", "The current amount goes in value and the total goes in max."],
    ['اكتب value="3" max="5" داخل <progress> وحط النص 3 of 5 قبل </progress>.', 'Add value="3" max="5" on <progress> and put 3 of 5 before </progress>.']
  ],
  [
    "suggestions",
    ["اختيارات مقترحة لحقل قابل للكتابة", "Suggest values for a text field"],
    ['اكتب datalist بمعرّف id="cities" وجوّاه عنصرين option فاضيين: الأول value="Cairo" والتاني value="Giza".', 'Write a datalist with id="cities" and two empty options: value="Cairo" then value="Giza".'],
    '<datalist id="cities"><option value="Cairo"></option><option value="Giza"></option></datalist>',
    '<label for="city">City</label><input id="city" list="cities">',
    ["الحقل الجاهز فيه list=\"cities\"، فالمعرّف id بتاع datalist لازم يطابقه.", "The input already has list=\"cities\", so datalist needs the matching id."],
    ['حط <option value="Cairo"></option> وبعده <option value="Giza"></option> جوّه <datalist id="cities">...</datalist>.', 'Place <option value="Cairo"></option> then <option value="Giza"></option> inside <datalist id="cities">...</datalist>.']
  ]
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
  ["padding", ["فراغ جوّه البطاقة", "Space inside a card"], "padding", "16px", "box", ["النص يبعد عن الحافة", "The text moves away from the edge"], ["عايزين فراغ داخلي بين النص وحافة البطاقة نفسها.", "We want internal space between the text and the card's border."]],
  ["margin", ["فراغ برّه البطاقة", "Space outside a card"], "margin-block-end", "12px", "box", ["البطاقة التالية تبعد", "The next card moves farther away"], ["عايزين نبعد البطاقة اللي تحت من برّه بدون ما نكبّر البطاقة نفسها.", "Push the next card away externally without enlarging the card itself."]],
  ["border", ["حد مرئي للبطاقة", "Give a card a visible border"], "border", "2px solid teal", "box", ["يظهر خط على الحافة", "A line appears around the edges"], ["الحد بيحتاج سُمك ثم نمط الخط ثم اللون بالترتيب.", "A shorthand border needs width, line style, and color in that order."]],
  ["border-radius", ["أركان دائرية", "Round the corners"], "border-radius", "12px", "box", ["يتغيّر شكل الركن", "The corner shape changes"], ["تدوير زوايا الصندوق بيتعمل بوحدة طول مثل px.", "Round box corners using a length unit such as px."]],
  ["text-align", ["وسّط الفقرة", "Center paragraph text"], "text-align", "center", "paragraph", ["النص يتوسّط العرض", "Text is horizontally centered"], ["محاذاة السطور أفقيًا داخل الفقرة بتتحدد بخاصية text-align.", "Horizontal text alignment inside a paragraph uses text-align."]],
  ["max-width", ["امنع السطر من الطول الزائد", "Limit the line length"], "max-width", "25ch", "paragraph", ["السطر يلتفّ أسرع", "The paragraph wraps sooner"], ["وحدة ch بتقيس عرض الحرف تقريبيًا، فمناسبة لتحديد طول السطر المريح.", "The ch unit approximates character width, making it ideal for readable line length."]],
  ["line-height", ["وسّع المسافة بين السطور", "Add space between lines"], "line-height", "1.8", "paragraph", ["السطور تبعد عن بعض", "The baselines grow farther apart"], ["القيمة بدون وحدة بتضبط ارتفاع السطر نسبة لحجم الخط نفسه.", "A unitless value scales line height relative to the element's font size."]],
  ["font-weight", ["زود سماكة الخط", "Increase font weight"], "font-weight", "700", "paragraph", ["الحروف تبان أتقل", "The letters look heavier"], ["الدرجة 700 بتعادل bold في سماكة الخطوط الرقمية.", "Weight 700 matches bold on the numeric font weight scale."]],
  ["flex-display", ["اعرض العناصر في صف", "Place items in one row"], "display", "flex", "stack", ["العناصر تظهر جنب بعض", "Items appear side by side"], ["تغيير نظام ترتيب الأبناء لصف مرن بيبدأ بـ display.", "Switching children into a horizontal flexible row starts with display."]],
  ["flex-gap", ["افصل بين عناصر الصف", "Set space between row items"], "gap", "10px", "flex", ["الفراغ يظهر بين العناصر", "Spacing appears between the items"], ["المسافة الموحدة بين عناصر flex أو grid بتتكتب بـ gap.", "Uniform space between flex or grid items is set with gap."]],
  ["flex-justify", ["وزّع العناصر ناحية الطرفين", "Distribute row items to the edges"], "justify-content", "space-between", "flex", ["أول وآخر عنصر يوصلوا للطرفين", "The first and last items reach the edges"], ["المحاذاة على المحور الرئيسي في flex بتتظبط بـ justify-content.", "Alignment along the main flex axis is controlled with justify-content."]],
  ["flex-align", ["ساوِ مراكز العناصر رأسيًا", "Align items at their vertical centers"], "align-items", "center", "tall", ["العناصر المختلفة في الطول تتوسّط", "Items of different heights share a center"], ["المحاذاة العمودية في صف flex بتتحكم فيها align-items.", "Vertical alignment inside a flex row is controlled with align-items."]],
  ["flex-wrap", ["لفّ العناصر لما المساحة تضيق", "Wrap items when space runs out"], "flex-wrap", "wrap", "narrow", ["عنصر ينتقل لسطر تاني", "An item moves to the next line"], ["الافتراضي في flex هو سطر واحد؛ فعّل الالتفاف علشان العناصر تنزل سطر تاني.", "Flex rows stay on one line by default; enable wrapping so items flow down."]],
  ["grid-columns", ["شبكة بعمودين", "Build a two-column grid"], "grid-template-columns", "1fr 1fr", "grid", ["تظهر مساحة لعنصرين في نفس الصف", "Two items fit in the first row"], ["كل قيمة 1fr بتعرّف عمود مرن بياخد حصة متساوية من العرض.", "Each 1fr value defines one flexible column taking an equal share of space."]],
  ["grid-align", ["وسّط المحتوى في كل خلية", "Center each grid item"], "justify-items", "center", "grid", ["كل عنصر يبقى في وسط خليته أفقيًا", "Each item is horizontally centered in its cell"], ["توسيط كل عنصر أفقيًا جوّه خليته في الشبكة بيتعمل بـ justify-items.", "Centering each child horizontally inside its grid cell uses justify-items."]],
  ["text-overflow", ["اختصر النص المقطوع بنقط", "Show an ellipsis on clipped text"], "text-overflow", "ellipsis", "overflow", ["النص المقطوع ينتهي بعلامة …", "Clipped text ends in an ellipsis"], ["overflow: hidden وwhite-space: nowrap جاهزين؛ ناقص إظهار علامة ….", "overflow: hidden and white-space: nowrap are already set; add the ellipsis behavior."]],
  ["grid-span", ["خلّي عنوان الشبكة بعرض صف كامل", "Span a heading across both columns"], "grid-column", "1 / -1", "span", ["العنوان يمتد على العمودين", "The heading spans both columns"], ["من خط الشبكة الأول 1 لحد الخط الأخير -1 يعني امتداد كامل العرض.", "From line 1 to line -1 spans from the first grid line to the very last."]],
  ["adaptive-grid", ["أعمدة بتتكيّف مع المساحة", "Fit columns to the available space"], "grid-template-columns", "repeat(auto-fit, minmax(90px, 1fr))", "grid", ["عدد الأعمدة يتبع العرض المتاح", "The available width determines the column count"], ["repeat مع auto-fit وminmax بتغيّر عدد الأعمدة تلقائيًا حسب المساحة.", "Combining repeat, auto-fit, and minmax adapts column count to available width."]],
  ["sticky-bar", ["ثبّت عنوان منطقة التمرير", "Keep a heading visible while scrolling"], "position", "sticky", "sticky", ["العنوان يفضل ظاهر وإنت بتمرّر داخل المنطقة", "The heading stays visible when you scroll inside the area"], ["top: 0 جاهز على العنوان؛ ناقص نوع التموضع اللي يثبّته وقت التمرير.", "top: 0 is already set; choose the positioning mode that sticks during scrolling."]],
  ["clamp-width", ["عرض مرن بين حدين", "Give a box a bounded flexible width"], "width", "clamp(120px, 60%, 260px)", "box", ["العرض يتغيّر داخل الحدّين", "Width responds within the bounds"], ["دالة clamp بتاخد 3 قيم: أقل عرض، العرض المفضّل، وأكبر عرض.", "clamp takes three arguments: minimum width, preferred width, and maximum width."]],
  ["aspect-ratio", ["نسبة أبعاد ثابتة للبطاقة", "Keep a constant aspect ratio"], "aspect-ratio", "16 / 9", "box", ["الارتفاع يتبع عرض البطاقة", "Height is derived from width"], ["نسبة العرض إلى الارتفاع بتتكتب بعلامة القسمة / بين الرقمين.", "Write the width-to-height ratio with a slash (/) between the two numbers."]],
  ["overflow-wrap", ["لف كلمة طويلة", "Wrap long text within the container"], "overflow-wrap", "anywhere", "long", ["النص الطويل يفضل جوّه الصندوق", "The long token stays inside the box"], ["لما كلمة واحدة أطول من الصندوق، overflow-wrap بتسمح بكسرها لسطر تاني.", "When a single long word overflows its box, overflow-wrap lets it break safely."]]
];

const jsDrills = [
  ["show-message", ["اعرض رسالة من متغيّر", "Display a message from a variable"], ["المتغيّر message جاهز. اعرض قيمته داخل output.textContent.", "The message variable is ready. Display its value in output.textContent."], 'const message = "Welcome";', "output.textContent = message;", "Welcome", undefined, ["المتغيّر message جاهز؛ اسنده لـ output.textContent.", "Assign the existing message variable to output.textContent."], ["اكتب output.textContent = message; بدون علامات تنصيص حول اسم المتغيّر.", "Write output.textContent = message; without quotes around the variable name."]],
  ["add-prices", ["اجمع سعرين", "Add two prices"], ["المتغيّران first وsecond جاهزان. اجمعهما واعرض الناتج في output.textContent.", "first and second are ready. Add them and display the sum in output.textContent."], "const first = 35, second = 25;", "output.textContent = first + second;", "60", undefined, ["استخدم معامل الجمع + بين المتغيّرين الجاهزين.", "Use the + operator between the two existing variables."], ["اكتب التعبير first + second على يمين output.textContent =.", "Place first + second on the right side of output.textContent =."]],
  ["convert-input", ["حوّل النص لرقم قبل الحساب", "Convert text to a number first"], ['المتغيّر raw نص قيمته "3". حوّله لرقم بدالة Number، اجمع عليه 2، واعرض الناتج في output.textContent.', 'raw holds the string "3". Convert it with Number, add 2, and display the result in output.textContent.'], 'const raw = "3";', "output.textContent = Number(raw) + 2;", "5", undefined, ["لو جمعت النص مباشر هتطلع النتيجة \"32\"؛ حوّل raw لرقم الأول.", "Adding directly to a string produces \"32\"; convert raw to a number first."], ["اكتب Number(raw) + 2 وأسندها لـ output.textContent.", "Assign Number(raw) + 2 to output.textContent."]],
  ["seat-count", ["احسب الأماكن الباقية", "Calculate remaining seats"], ["المتغيّران capacity وtaken جاهزان. اطرح taken من capacity واعرض الناتج في output.textContent.", "capacity and taken are ready. Subtract taken from capacity and display the result in output.textContent."], "const capacity = 20, taken = 13;", "output.textContent = capacity - taken;", "7", undefined, ["الباقي = السعة الكلية ناقص المحجوز.", "Remaining seats equal total capacity minus taken seats."], ["اكتب output.textContent = capacity - taken; بنفس الترتيب.", "Write output.textContent = capacity - taken; in that order."]],
  ["line-total", ["اضرب العدد في سعر الوحدة", "Multiply quantity by unit price"], ["المتغيّران unit وquantity جاهزان. اضربهما واعرض الناتج في output.textContent.", "unit and quantity are ready. Multiply them and display the result in output.textContent."], "const unit = 12, quantity = 3;", "output.textContent = unit * quantity;", "36", undefined, ["استخدم معامل الضرب * بين المتغيّرين.", "Use the * operator between the two variables."], ["اكتب output.textContent = unit * quantity;.", "Write output.textContent = unit * quantity;."]],
  ["stock-branch", ["اعرض حالة المخزون", "Display stock availability"], ['المتغيّر stock جاهز. بتعبير شرطي (ternary)، اعرض "Available" لو stock > 0 وإلا "Sold out" في output.textContent.', 'stock is ready. Use a ternary to display "Available" if stock > 0, or "Sold out" in output.textContent.'], "const stock = 0;", 'output.textContent = stock > 0 ? "Available" : "Sold out";', "Sold out", undefined, ["التعبير الشرطي شكله: الشرط ? قيمة_لو_صح : قيمة_لو_غلط.", "A ternary expression has the form: condition ? valueIfTrue : valueIfFalse."], ['الشرط هو stock > 0، ثم ? "Available" ثم : "Sold out".', 'Use stock > 0 as the condition, followed by ? "Available" : "Sold out".']],
  ["trim-search", ["شيل الفراغات من البحث", "Trim search text"], ["المتغيّر search جاهز وفيه مسافات زايدة في الطرفين. اعرضه بعد trim() في output.textContent.", "search is ready with leading and trailing spaces. Display it after trim() in output.textContent."], 'const search = "  JavaScript  ";', "output.textContent = search.trim();", "JavaScript", undefined, ["دالة trim بتشيل المسافات من بداية ونهاية النص فقط.", "trim() removes spaces from the start and end of a string."], ["استدعِ search.trim() بالأقواس الفاضية وأسندها لـ output.textContent.", "Call search.trim() with empty parentheses and assign it to output.textContent."]],
  ["first-item", ["اقرأ أول عنصر", "Read the first array item"], ["المصفوفة tasks جاهزة. اعرض أول عنصر فيها (فهرس 0) داخل output.textContent.", "The tasks array is ready. Display its first item (index 0) in output.textContent."], 'const tasks = ["Read", "Try", "Review"];', "output.textContent = tasks[0];", "Read", undefined, ["الفهرسة في مصفوفات JavaScript بتبدأ من 0 مش 1.", "Array indexing in JavaScript starts at 0, not 1."], ["اكتب tasks[0] وأسندها لـ output.textContent.", "Assign tasks[0] to output.textContent."]],
  ["last-item", ["اقرأ آخر عنصر باستخدام الطول", "Find the last item using length"], ["المصفوفة tasks جاهزة. استخدم tasks.length علشان توصل لآخر عنصر واعرضه في output.textContent.", "The tasks array is ready. Use tasks.length to access its last item and display it in output.textContent."], 'const tasks = ["Read", "Try", "Review"];', "output.textContent = tasks[tasks.length - 1];", "Review", undefined, ["بما إن الفهرس بيبدأ من 0، آخر عنصر مكانه الطول ناقص واحد.", "Since indexing starts at 0, the last item sits at length minus 1."], ["اكتب tasks[tasks.length - 1] وأسندها لـ output.textContent.", "Assign tasks[tasks.length - 1] to output.textContent."]],
  ["object-field", ["اقرأ خاصية في كائن", "Read an object property"], ["الكائن product جاهز. اعرض قيمة الخاصية product.name في output.textContent.", "The product object is ready. Display product.name in output.textContent."], 'const product = { name: "Notebook", price: 35 };', "output.textContent = product.name;", "Notebook", undefined, ["بنوصل لقيمة خاصية في كائن بكتابة اسم الكائن وبعده نقطة ثم اسم الخاصية.", "Read an object property with dot notation: object.property."], ["اكتب output.textContent = product.name;.", "Write output.textContent = product.name;."]],
  ["call-function", ["مرّر قيمة لدالة", "Pass a value to a function"], ["الدالة double جاهزة. استدعِها بالقيمة 6 واعرض الناتج في output.textContent.", "The double function is ready. Call it with 6 and display the result in output.textContent."], "const double = value => value * 2;", "output.textContent = double(6);", "12", undefined, ["مرّر الرقم 6 بين أقواس استدعاء الدالة double.", "Pass 6 inside the parentheses when calling double."], ["اكتب output.textContent = double(6);.", "Write output.textContent = double(6);."]],
  ["count-clicks", ["اربط زرًا بعدّاد", "Connect a button to a counter"], ["المتغيّرات button وcount وoutput جاهزة. اربط حدث click على button بدالة سهمية تزود count بـ ++count وتحط الناتج في output.textContent.", "button, count, and output are ready. Attach a click listener to button with an arrow function that sets output.textContent to ++count."], "let count = 0;", 'button.addEventListener("click", () => { output.textContent = ++count; });', "1", "button", ["اربط الحدث بـ addEventListener على المتغيّر button.", "Register the event listener with addEventListener on button."], ["مرّر \"click\" ثم () => { output.textContent = ++count; }.", "Pass \"click\" and then () => { output.textContent = ++count; }."]],
  ["copy-field", ["اعرض اللي اتكتب في الحقل", "Display the current field value"], ["المتغيّرات button وfield وoutput جاهزة. اربط حدث click على button بدالة سهمية تنقل field.value إلى output.textContent.", "button, field, and output are ready. Attach a click listener to button with an arrow function that sets output.textContent to field.value."], 'const field = document.querySelector("input");', 'button.addEventListener("click", () => { output.textContent = field.value; });', "Hello", "input", ["الحدث بيتربط على button، والقيمة بتتقرأ من field.value.", "Listen on button and read the current text from field.value."], ["داخل الدالة السهمية اكتب output.textContent = field.value;.", "Inside the arrow function body, write output.textContent = field.value;."]],
  ["find-by-id", ["البحث بمعرّف", "Look up an object by ID"], ["المصفوفة items جاهزة. استخدم find مع item => item.id === 2 علشان توصل للعنصر، وبعدين اعرض الخاصية name في output.textContent.", "The items array is ready. Use find with item => item.id === 2, then display its name property in output.textContent."], 'const items = [{id: 1, name: "Pen"}, {id: 2, name: "Bag"}];', "output.textContent = items.find(item => item.id === 2).name;", "Bag", undefined, ["دالة find بترجّع الكائن المطابق نفسه (مش مصفوفة)، فتقدر تقرأ .name منه مباشر.", "find returns the matching object directly (not an array), so you can read .name right after it."], ["اكتب items.find(item => item.id === 2).name وأسندها لـ output.textContent.", "Assign items.find(item => item.id === 2).name to output.textContent."]],
  ["object-destructure", ["استخرج السعر من كائن", "Extract a price by destructuring"], ["الكائن item جاهز. استخرج price منه باستخدام const destructuring، ثم اعرضها في output.textContent.", "The item object is ready. Destructure price from item with const, then display it in output.textContent."], "const item = { price: 25 };", "const { price } = item;\noutput.textContent = price;", "25", undefined, ["تفكيك الكائن بيستخدم أقواس متعرّجة { } حول اسم الخاصية على شمال علامة =.", "Object destructuring wraps the property name in curly braces { } on the left of =."], ["السطر الأول: const { price } = item; والسطر التاني: output.textContent = price;.", "Line 1: const { price } = item; and line 2: output.textContent = price;."]],
  ["map-values", ["ضاعف كل رقم في قائمة", "Double every number in a list"], ['المصفوفة values جاهزة. استخدم values.map بدالة value => value * 2، وبعدين اجمع النواتج بـ join(", ") واعرضها في output.textContent.', 'The values array is ready. Use values.map with value => value * 2, join with ", ", and display in output.textContent.'], "const values = [3, 5, 8];", 'output.textContent = values.map(value => value * 2).join(", ");', "6, 10, 16", undefined, ["map بتحوّل كل عنصر وترجّع مصفوفة جديدة، ثم join بتحوّلها لنص واحد.", "map transforms each item into a new array, then join formats it as one string."], ['اربط السلسلة: values.map(value => value * 2).join(", ") واحفظها في output.textContent.', 'Chain values.map(value => value * 2).join(", ") and assign to output.textContent.']],
  ["filter-available", ["اعرض الكميات المتاحة بس", "Keep positive quantities only"], ['المصفوفة counts جاهزة. صفّيها بـ filter بشرط count => count > 0، وبعدين اجمع النواتج بـ join(", ") واعرضها في output.textContent.', 'The counts array is ready. Filter it with count => count > 0, join with ", ", and display in output.textContent.'], "const counts = [0, 3, 0, 2];", 'output.textContent = counts.filter(count => count > 0).join(", ");', "3, 2", undefined, ["filter بتحتفظ بالعناصر اللي يتحقق فيها الشرط بس.", "filter keeps only the items that satisfy the predicate."], ['اربط السلسلة: counts.filter(count => count > 0).join(", ") واحفظها في output.textContent.', 'Chain counts.filter(count => count > 0).join(", ") and assign to output.textContent.']],
  ["sum-with-reduce", ["اجمع ساعات الحضور", "Sum hours with reduce"], ["المصفوفة hours جاهزة. استخدم reduce بمعاملين (sum, value) وقيمة بداية 0، واعرض المجموع في output.textContent.", "The hours array is ready. Use reduce with parameters (sum, value) and initial value 0, then display the total in output.textContent."], "const hours = [2, 3, 4];", "output.textContent = hours.reduce((sum, value) => sum + value, 0);", "9", undefined, ["الدالة جوّه reduce بتجمع value على sum، وبنبدأ من 0 كوسيط ثاني.", "The callback adds value to sum, and 0 is passed as the second argument to reduce."], ["اكتب hours.reduce((sum, value) => sum + value, 0) وأسندها لـ output.textContent.", "Assign hours.reduce((sum, value) => sum + value, 0) to output.textContent."]],
  ["nullish-fallback", ["بديل لو الملف ناقص", "Provide a fallback for a missing profile"], ['الكائن person جاهز وفيه profile: null. استخدم ?. و?? علشان تعرض person.profile?.name أو البديل "Guest" في output.textContent.', 'person has profile: null. Use ?. and ?? to display person.profile?.name or "Guest" in output.textContent.'], "const person = { profile: null };", 'output.textContent = person.profile?.name ?? "Guest";', "Guest", undefined, ["?. بتمنع الخطأ لو profile بـ null، و?? بتدّي قيمة بديلة لو النتيجة null أو undefined.", "?. avoids throwing when profile is null, and ?? supplies a fallback for null or undefined."], ['اكتب person.profile?.name ?? "Guest" وأسندها لـ output.textContent.', 'Assign person.profile?.name ?? "Guest" to output.textContent.']],
  ["sorted-copy", ["رتّب نسخة من غير تعديل الأصل", "Sort a copy without mutating the original"], ['المصفوفة scores جاهزة. انسخها بـ [...scores] ورتّبها تصاعديًا بـ sort((a, b) => a - b)، ثم اعرضها بـ join(", ") في output.textContent.', 'scores is ready. Copy it with [...scores], sort numerically with sort((a, b) => a - b), join with ", ", and display in output.textContent.'], "const scores = [12, 2, 30];", 'output.textContent = [...scores].sort((a, b) => a - b).join(", ");', "2, 12, 30", undefined, ["من غير دالة مقارنة (a, b) => a - b، sort بتقارن الأرقام كنص وبتغلط في 12 و2.", "Without (a, b) => a - b, sort compares numbers alphabetically and misorders 12 and 2."], ['اكتب [...scores].sort((a, b) => a - b).join(", ") وأسندها لـ output.textContent.', 'Assign [...scores].sort((a, b) => a - b).join(", ") to output.textContent.']],
  ["spread-merge", ["ادمج قائمتين مع الحفاظ عليهم", "Merge two arrays without modifying them"], ['المصفوفتان a وb جاهزتان. ادمج a ثم b باستخدام spread، واعرضهم بـ join(", ") في output.textContent.', 'Arrays a and b are ready. Merge a then b using spread, join with ", ", and display in output.textContent.'], "const a = [1, 2], b = [6];", 'output.textContent = [...a, ...b].join(", ");', "1, 2, 6", undefined, ["معامل الانتشار ... بيفك عناصر كل مصفوفة جوّه مصفوفة جديدة.", "The spread operator ... unpacks each array's elements into a new array."], ['اكتب [...a, ...b].join(", ") وأسندها لـ output.textContent.', 'Assign [...a, ...b].join(", ") to output.textContent.']],
  ["promise-then", ["اعرض قيمة Promise بعد الحل", "Display a resolved Promise value"], ["الـ Promise جاهز باسم pending. استخدم then بدالة سهمية تاخد value وتحطها في output.textContent.", "The pending Promise is ready. Use then with an arrow callback taking value and setting output.textContent."], 'const pending = Promise.resolve("Ready");', "pending.then(value => { output.textContent = value; });", "Ready", undefined, ["القيمة الجاهزة من Promise بتوصل كمعامل للدالة اللي بتبعتها لـ then.", "The resolved value arrives as the parameter of the callback passed to then."], ["اكتب pending.then(value => { output.textContent = value; });.", "Write pending.then(value => { output.textContent = value; });."]]
];

const levels = (index, beginner, intermediate) => index < beginner ? "beginner" : index < intermediate ? "intermediate" : "advanced";

function htmlLab([id, title, goal, canonical, context = "", hint, detailHint], index) {
  const tag = canonical.match(/^<([a-z\d]+)/)[1];
  const startingMarkup = tag === "th"
    ? "<table><thead><tr>{{apply}}</tr></thead><tbody><tr><td>40</td></tr></tbody></table>"
    : context + "{{apply}}";
  return shortPractice({
    id: "html-" + id, topic: "html", level: levels(index, 8, 15), title, goal,
    sketch: [["الجزء المستهدف", "Target area"], ["معاينة النتيجة", "Result preview"]],
    plan: [
      ["إيه اللي هنشتغل عليه؟", "What are we changing?"],
      ["معنى جزء من هيكل الصفحة", "The meaning of part of the page structure"],
      ["طريقة فرز البيانات", "How data is sorted"]
    ],
    planHint: ["تمرين HTML بيركّز على بناء العناصر ودلالتها في الصفحة.", "HTML exercises focus on semantic structure and page elements."],
    planDetailHint: ["إحنا مش بنفرز بيانات من قاعدة بيانات؛ إحنا بنضيف عنصرًا ذا معنى داخل الصفحة.", "We are not sorting database records; we are adding a meaningful element to the page markup."],
    step: { kind: "html", canonical, hint, detailHint },
    review: [
      ["أنهي وسم مسؤول عن الوظيفة دي؟", "Which tag provides this behavior?"],
      sameText(tag), sameText(tag === "div" ? "span" : "div")
    ],
    reviewHint: ["بص على اسم أول وسم فتحته في الكود اللي كتبته.", "Look at the main opening tag you wrote in the previous step."],
    reviewDetailHint: ["الوسم الأساسي اللي نفّذ الوظيفة المطلوبة في الخطوة اللي فاتت هو اللي بيطابق الإجابة.", "Match the semantic tag name you used rather than a generic wrapper tag."],
    web: { html: "<main>" + startingMarkup + "</main>", css: "", initialPreview: Boolean(context) }
  });
}

function cssLab([id, title, property, value, layout, outcome, hint], index) {
  const [html, css] = layouts[layout];
  return shortPractice({
    id: "css-" + id, topic: "css", level: levels(index, 8, 16), title,
    goal: [
      "المحدد .target جاهز. اكتب تصريح CSS واحد فقط لـ " + property + " بالقيمة " + value + " وقارن قبل وبعد.",
      "The .target selector is already applied. Write one CSS declaration setting " + property + " to " + value + " and compare Before and After."
    ],
    sketch: [["العنصر .target", "The .target element"], ["المعاينة", "Preview"]],
    plan: [
      ["في الخطوة دي هتغيّر إيه؟", "What will this step change?"],
      ["عرض نفس العناصر", "Presentation of the same elements"], ["النص اللي داخلها", "The text inside those elements"]
    ],
    planHint: ["CSS مسؤولة عن الشكل والمسافات، من غير ما تغيّر النص المكتوب.", "CSS controls appearance and layout without editing the text itself."],
    planDetailHint: ["اختار الجانب اللي بيتحكم في تنسيق العنصر وتوزيعه في المعاينة.", "Choose the option that describes visual presentation rather than changing text content."],
    step: {
      kind: "css", property, allowed: [value], selector: ".target", example: property + ": " + value + ";",
      hint,
      detailHint: [
        "اكتب " + property + "، بعدها نقطتين، ثم " + value + "، وأنهِ بفاصلة منقوطة.",
        "Write " + property + ", a colon, " + value + ", and end with a semicolon."
      ],
      measure: { property, label: sameText(property) }
    },
    review: [
      ["إيه اللي تلاحظه بعد التشغيل؟", "What do you notice after applying the rule?"],
      outcome, ["النص نفسه اتبدّل", "The text content was replaced"]
    ],
    reviewHint: ["قارن شكل العنصر قبل وبعد تشغيل التصريح في المعاينة.", "Compare the element's appearance before and after applying the declaration."],
    reviewDetailHint: ["الكلمات اللي داخل العنصر فضلت زي ما هي؛ اللي اتغيّر هو الشكل اللي ظهر في المعاينة.", "The text inside the element stayed identical; pick the visual change you actually observed."],
    web: { html, css, initialPreview: true }
  });
}

function jsLab([id, title, goal, setup, canonical, output, interaction, hint, detailHint], index) {
  const controls = interaction === "input" ? '<label>Message <input value="Hello"></label>' : "";
  const button = interaction ? '<button type="button">Try</button>' : "";
  const script = 'const output = document.querySelector("#result");\n'
    + (interaction ? 'const button = document.querySelector("button");\n' : "") + setup + "\n{{apply}}";
  const lab = shortPractice({
    id: "js-" + id, topic: "javascript", level: levels(index, 8, 15), title, goal,
    sketch: [["البيانات الجاهزة", "Ready data"], ["الخطوة البرمجية", "Code step"], ["النتيجة", "Result"]],
    plan: [
      ["فين هيظهر ناتج الخطوة؟", "Where will the result appear?"],
      ["العنصر output في المعاينة", "The output element in the preview"],
      ["ملف تنسيق الصفحة", "The stylesheet"]
    ],
    planHint: ["الكود الجاهز بيحدّث نص عنصر في الصفحة عن طريق المتغيّر output.", "The starter code updates text inside a page element via the output variable."],
    planDetailHint: ["ملف التنسيق للتصميم فقط؛ النتيجة البرمجية بتتكتب داخل العنصر المخصّص لها في المعاينة.", "The stylesheet only handles styling; the JavaScript result is written to the preview element."],
    step: {
      kind: "js", canonical,
      previewExpected: interaction ? undefined : output,
      hint,
      detailHint
    },
    review: [
      ["إيه النص اللي ظهر بعد تشغيل الخطوة؟", "What text appeared after running the step?"],
      sameText(output), sameText("—")
    ],
    reviewHint: ["بص على النتيجة اللي ظهرت بعد تنفيذ الكود بدل الشرطة الافتراضية.", "Check the text displayed after running the code instead of the initial dash."],
    reviewDetailHint: ["الناتج الصحيح هو القيمة الفعلية اللي اتحطت في output.textContent لما شغّلت الخطوة.", "Pick the actual value written to output.textContent when your code ran."],
    web: {
      html: controls + button + '<p id="result">—</p>', js: script, initialPreview: true,
      interaction: interaction ? { selector: "button", check: interaction === "input" ? "output.textContent === field.value" : "Number(output.textContent) > 0" } : undefined
    }
  });
  if (interaction) {
    lab.steps[2] = {
      id: "try", kind: "interact", title: ["جرّب الزر", "Try the button"],
      task: ["اضغط زر Try في المعاينة ولاحظ تغيّر النص داخل عنصر النتيجة.", "Press the Try button in the preview and watch the result text update."],
      hint: ["الزر اسمه Try فوق سطر النتيجة في المعاينة.", "The Try button sits above the result line in the preview."],
      detailHint: ["الخطوة بتنجح لما تضغط Try ويتغيّر النص المعروض حسب الكود اللي كتبته.", "The step passes when you press Try and the displayed text updates as programmed."]
    };
  }
  return lab;
}

export const expandedWebLabs = [...htmlDrills.map(htmlLab), ...cssDrills.map(cssLab), ...jsDrills.map(jsLab)];
