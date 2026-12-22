// @ts-nocheck — Verbatim practice content migrated from root.
export const webLabs = [
  {
    id: "reading-card",
    title: ["بطاقة كتاب سهلة القراءة", "Build a readable book card"],
    goal: ["رتّب عنوان الكتاب ووصفه داخل البطاقة، وبعدين وسّع المسافة بين سطور الوصف علشان القراءة تبقى أريح.", "Arrange a book title and description inside a card, then widen the line spacing so the description is easier to read."],
    sketch: [["عنصر أول", "First element"], ["عنصر ثاني", "Second element"]],
    web: { html: '<article class="book">{{heading}}{{description}}</article>' },
    steps: [
      {
        id: "plan", kind: "choice", title: ["رتّب اللي القارئ يشوفه", "Decide what the reader sees first"],
        task: ["القارئ بيدوّر على اسم كتاب وسط بطاقات كتير. إيه أول عنصر لازم يظهر فوق في البطاقة؟", "A reader is scanning several cards for a book name. Which element should appear first at the top?"],
        options: [["وصف الكتاب", "The description"], ["عنوان الكتاب", "The book title"]], correct: 1,
        hint: ["خلّي العين تلقط اسم الكتاب بسرعة قبل ما تقرأ تفاصيله.", "Let the eye catch the book name before reading the details."],
        detailHint: ["الوصف طويل وبيشرح التفاصيل؛ اللي يميّز البطاقة من أول نظرة هو الاسم فوق.", "The description holds details; the title at the top lets readers identify the card at a glance."]
      },
      {
        id: "heading", kind: "html", tag: "h2", text: "required",
        title: ["حط اسم الكتاب في العنوان", "Add the book title"],
        task: ["اكتب عنصر h2 وبداخله أي اسم كتاب من اختيارك علشان يظهر كعنوان للبطاقة داخل عنصر article.", "Write an h2 element containing any book name so it serves as the card heading inside article."],
        hint: ["العنوان الثانوي بيتكتب بوسم فتح h2 ووسم قفل /h2، وبينهم النص.", "A secondary heading uses an opening h2 tag and a closing /h2 tag with the title between them."],
        detailHint: ["اكتب اسم الكتاب داخل وسمَي h2 مباشرة بدون وسوم زيادة، مثل: <h2>أول خطوات الويب</h2>.", "Put the book name directly inside the h2 tags with no extra markup, e.g. <h2>First Steps on the Web</h2>."],
        example: ["<h2>أول خطوات الويب</h2>", "<h2>First Steps on the Web</h2>"]
      },
      {
        id: "description", kind: "html", tag: "p", text: "required",
        title: ["اكتب وصف الكتاب", "Write a book description"],
        task: ["اكتب فقرة بعنصر p وبداخلها جملة وصفية طويلة كفاية علشان يبان التفاف النص على سطرين أو أكثر.", "Write a p element containing a description long enough to wrap onto at least two lines."],
        hint: ["الفقرة بتتحط بعد العنوان داخل نفس البطاقة بوسم p.", "Place the paragraph after the heading inside the same card using a p tag."],
        detailHint: ["اكتب جملة كاملة (حوالي 10 كلمات أو أكثر) بين وسمي p و/p علشان تقدر تلاحظ أثر ارتفاع السطر في الخطوة الجاية.", "Write a full sentence (around 10+ words) between p and /p so you can see the effect of line height in the next step."],
        example: ["<p>دليل صغير يشرح ازاي تبني أول صفحة، وتجرّب كل تغيير قبل ما تكمل.</p>", "<p>A short guide to building your first page and previewing each change as you go.</p>"]
      },
      {
        id: "leading", kind: "css", selector: ".book p", property: "line-height", allowed: ["1.5", "1.6", "1.75", "1.8", "2"],
        measure: { property: "line-height", label: ["ارتفاع السطر", "Line height"] },
        title: ["افتح مساحة بين سطور الوصف", "Give the description's lines space"],
        task: ["اكتب تصريح CSS واحد فقط لـ line-height (المحدد .book p جاهز) بقيمة مثل 1.5 أو 1.6 أو 1.75 أو 1.8 أو 2.", "Write one CSS declaration for line-height (the .book p selector is already applied) using a value like 1.5, 1.6, 1.75, 1.8, or 2."],
        hint: ["القيمة من غير وحدة (مثل 1.75) بتضرب ارتفاع السطر في حجم الخط تلقائيًا.", "A unitless value like 1.75 multiplies the line height relative to the font size."],
        detailHint: ["الصيغة المطلوبة: اسم الخاصية، نقطتان، قيمة من القائمة (مثل 1.75)، ثم فاصلة منقوطة في الآخر.", "Format: property name, colon, one allowed value (like 1.75), and a trailing semicolon."],
        example: ["line-height: 1.75;", "line-height: 1.75;"]
      }
    ]
  },
  {
    id: "responsive-shelf",
    title: ["رف بطاقات يتأقلم مع الشاشة", "Build a responsive card shelf"],
    goal: ["حوّل قائمة الورش داخل .shelf لشبكة أعمدة مرنة باستخدام CSS Grid، وشوف الأعمدة وهي بتتوزّع مع عرض الشاشة.", "Turn the workshop list inside .shelf into a flexible CSS Grid and watch the columns adapt to the viewport width."],
    sketch: [["عنصر 1", "Item 1"], ["عنصر 2", "Item 2"], ["عنصر 3", "Item 3"]],
    web: {
      html: '<ul class="shelf">{{card}}<li>CSS</li><li>JavaScript</li></ul>',
      css: ".shelf { padding: 0; list-style: none; } .shelf li { padding: 8px; border: 1px solid #81ab96; border-radius: 6px; }"
    },
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد العنصر اللي بيتكرر", "Identify the repeated element"],
        task: ["عايز تعرض كذا ورشة جنب بعض في قائمة واحدة اسمها .shelf. إيه اللي هيتكرر جوّه القائمة؟", "You want several workshops side by side inside a single .shelf list. What repeats inside it?"],
        options: [["بطاقة لكل ورشة", "One card for each workshop"], ["الرف الكامل لكل ورشة", "The entire shelf for each workshop"]], correct: 0,
        hint: ["الحاوية الواحدة (.shelf) بتشيل كل العناصر من جواها.", "One container (.shelf) holds all the items inside it."],
        detailHint: ["لو كرّرنا الرف كله مش هنقدر نرتّب الورش في صف واحد مرن؛ اللي بيتكرر هو العنصر الداخلي لكل ورشة.", "Duplicating the whole shelf prevents items from sharing one flexible grid; repeat only the item for each workshop."]
      },
      {
        id: "card", kind: "html", tag: "li", text: "required",
        title: ["ضيف أول ورشة", "Add the first workshop"],
        task: ["اكتب عنصر li واحد فقط وبداخله اسم ورشة (مثل HTML). هيتضاف تلقائيًا قبل CSS وJavaScript داخل ul.shelf.", "Write one li element containing a workshop name (such as HTML). It will be inserted before CSS and JavaScript inside ul.shelf."],
        hint: ["كل عنصر في قائمة ul بيتكتب داخل وسمي li و/li.", "Each entry in a ul list is wrapped in li and /li tags."],
        detailHint: ["ما تكتبش ul تانية؛ اكتب فقط عنصر واحد فيه اسم الورشة مثل <li>HTML</li>.", "Do not write another ul; write only a single item with the workshop name, e.g. <li>HTML</li>."],
        example: ["<li>HTML</li>", "<li>HTML</li>"]
      },
      {
        id: "layout", kind: "css", selector: ".shelf", property: "display", allowed: ["grid"],
        measure: { property: "display", label: ["طريقة توزيع الرف", "Shelf layout"] },
        title: ["جهّز الرف للأعمدة", "Prepare the shelf for columns"],
        task: ["فعّل نظام Grid على القائمة .shelf بكتابة تصريح display واحد فقط (المحدد .shelf جاهز).", "Enable CSS Grid on .shelf by writing a single display declaration (the .shelf selector is already applied)."],
        hint: ["خاصية display هي اللي بتغيّر نظام ترتيب الأبناء داخل الحاوية.", "The display property switches how a container lays out its children."],
        detailHint: ["القيمة المطلوبة لنظام الشبكة هي grid، واكتب بعدها فاصلة منقوطة.", "The keyword for CSS Grid is grid, followed by a semicolon."],
        example: ["display: grid;", "display: grid;"]
      },
      {
        id: "columns", kind: "css", selector: ".shelf", property: "grid-template-columns",
        allowed: ["repeat(auto-fit, minmax(120px, 1fr))", "repeat(auto-fit,minmax(120px,1fr))", "repeat(auto-fit, minmax(120px,1fr))", "repeat(auto-fit,minmax(120px, 1fr))"],
        measure: { property: "grid-template-columns", label: ["عرض الأعمدة", "Column widths"] },
        title: ["خلّي عدد الأعمدة يتغيّر مع المساحة", "Let the available space decide the column count"],
        task: ["اضبط grid-template-columns على .shelf باستخدام repeat وauto-fit وminmax بحيث أقل عرض لكل بطاقة يبقى 120px وتتمدد بـ 1fr.", "Set grid-template-columns on .shelf using repeat, auto-fit, and minmax so each card is at least 120px wide and shares extra space with 1fr."],
        hint: ["استخدم repeat(auto-fit, ...) ومعاها دالة minmax للحد الأدنى والمرن.", "Combine repeat(auto-fit, ...) with minmax for the minimum and flexible widths."],
        detailHint: ["الحد الأدنى هو 120px والحد الأقصى 1fr داخل minmax(120px, 1fr)، والكل داخل repeat(auto-fit, ...).", "Pass 120px and 1fr to minmax(120px, 1fr) as the second argument of repeat(auto-fit, ...)."],
        example: ["grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));", "grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));"]
      },
      {
        id: "gap", kind: "css", selector: ".shelf", property: "gap", unit: "px", range: [8, 18],
        measure: { property: "gap", label: ["المسافة بين البطاقات", "Space between cards"] },
        title: ["افصل البطاقات اللي جنب بعض", "Separate adjacent cards"],
        task: ["اكتب تصريح gap واحد على .shelf بقيمة بالبكسل بين 8px و18px (المحدد جاهز).", "Write one gap declaration on .shelf with a pixel value between 8px and 18px (the selector is already applied)."],
        hint: ["خاصية gap بتضيف فراغًا موحدًا بين كل عمود وصف داخل الشبكة.", "The gap property inserts uniform space between grid columns and rows."],
        detailHint: ["اختار أي رقم من 8 إلى 18 ومعاه وحدة px (مثل 12px) بعد gap: وأنهِ بفاصلة منقوطة.", "Pick any number from 8 to 18 with the px unit (such as 12px) after gap: and end with a semicolon."],
        example: ["gap: 12px;", "gap: 12px;"]
      }
    ]
  },
  {
    id: "form-label",
    title: ["حقل تسجيل باسم واضح", "Build a labeled registration field"],
    goal: ["اربط عنوان الحقل بحقل البريد الإلكتروني id=\"email\"، وشوف المؤشر ينتقل للحقل لما تضغط على اسمه.", "Connect a visible label to the email input (id=\"email\") and watch focus jump to the input when you click the label."],
    sketch: [["اسم ظاهر", "Visible name"], ["مربع إدخال", "Input box"]],
    web: {
      html: '<div class="field">{{label}}<input type="email" id="email" autocomplete="off"></div>',
      interaction: { selector: 'label[for="email"]', check: 'document.activeElement === document.getElementById("email")' }
    },
    steps: [
      {
        id: "plan", kind: "choice", title: ["خلّي اسم الحقل ظاهر أثناء الكتابة", "Keep the field name visible while typing"],
        task: ["بعد ما المستخدم يكتب أول حرف، عايزه يفضل عارف إن الحقل ده للبريد الإلكتروني. تحط اسم الحقل فين؟", "After the user types the first character, they should still see that this field asks for their email. Where should the name live?"],
        options: [["في عنوان ظاهر بجانب الحقل", "A visible label beside the input"], ["في النص اللي بيختفي عند الكتابة", "The placeholder that disappears"]], correct: 0,
        hint: ["النص المؤقت بيختفي بمجرد بدء الكتابة، فاختار العنصر اللي يفضل ظاهر طول الوقت.", "Placeholder text disappears as soon as typing starts, so pick the option that stays visible."],
        detailHint: ["قارن بين الاختيارين: واحد بيختفي مع أول حرف والتاني دائم وبيساعد القارئ وبرامج قراءة الشاشة.", "Compare both options: one disappears on the first keystroke while the other stays visible and accessible."]
      },
      {
        id: "label", kind: "html", tag: "label", attribute: ["for", "email"], text: "required",
        title: ["اربط اسم الحقل بالمدخل", "Connect the label to the field"],
        task: ["اكتب عنصر label له الخاصية for قيمتها email (علشان تطابق id=\"email\" في حقل الإدخال) وبداخله نص واضح مثل البريد الإلكتروني.", "Write a label element with for=\"email\" (matching the input's id=\"email\") and clear label text such as Email address."],
        hint: ["الربط بيحصل لما قيمة for على label تطابق قيمة id على input بالحرف.", "The association works when the label's for value matches the input's id exactly."],
        detailHint: ["اكتب الخاصية for=\"email\" داخل وسم الفتح، وحط النص بين label و/label.", "Put for=\"email\" inside the opening tag and place the visible text between label and /label."],
        example: ['<label for="email">البريد الإلكتروني</label>', '<label for="email">Email address</label>']
      },
      {
        id: "layout", kind: "css", selector: ".field label", property: "display", allowed: ["block"],
        measure: { property: "display", label: ["عرض عنوان الحقل", "Label display"] },
        title: ["خلّي الاسم فوق الحقل", "Place the label above the input"],
        task: ["خلّي عنصر label يأخذ سطرًا مستقلًا فوق الحقل بكتابة تصريح display واحد فقط (المحدد .field label جاهز).", "Put the label on its own line above the input with one display declaration (the .field label selector is already applied)."],
        hint: ["عنصر label افتراضيًا بيبقى inline جنب الحقل؛ عايزينه يأخذ سطرًا لوحده.", "A label is inline by default so it sits beside the input; switch it to take its own line."],
        detailHint: ["القيمة اللي بتخلي العنصر يبدأ على سطر مستقل هي block، واكتبها كـ display: block;.", "The value that puts an element on its own line is block — write display: block;."] ,
        example: ["display: block;", "display: block;"]
      },
      {
        id: "try", kind: "interact", title: ["جرّب الضغط على اسم الحقل", "Try pressing the field label"],
        task: ["اضغط على نص اسم الحقل في المعاينة ولاحظ إن مؤشر الكتابة بينتقل مباشرة إلى حقل البريد.", "Click the label text in the preview and watch focus move straight into the email input."],
        hint: ["المعاينة فيها اسم الحقل اللي ربطته؛ اضغط على النص نفسه مش على المربع.", "Click the label text itself in the preview rather than clicking inside the input box."],
        detailHint: ["لأن for=\"email\" تطابق id=\"email\"، الضغط على الاسم بينقّل التركيز للحقل تلقائيًا.", "Because for=\"email\" matches id=\"email\", clicking the label automatically focuses the input."]
      }
    ]
  },
  {
    id: "faq",
    title: ["سؤال شائع يفتح إجابته", "Build an expandable FAQ"],
    goal: ["اعمل زر للسؤال بمعرّف question، وبرمجه علشان يبدّل إظهار الإجابة ويحدّث خاصية aria-expanded.", "Create a question button with id=\"question\", then wire it to toggle the answer and update aria-expanded."],
    sketch: [["جزء تفاعلي", "Interactive control"], ["محتوى مخفي", "Hidden content"]],
    web: {
      html: '<section class="faq">{{question}}<p id="answer" hidden>HTML · CSS · JavaScript</p></section>',
      js: 'const button = document.getElementById("question");\nconst answer = document.getElementById("answer");\nbutton?.setAttribute("aria-expanded", "false");\nbutton?.addEventListener("click", () => {\n  {{toggle}}\n  {{expose}}\n});',
      interaction: { selector: "#question", check: 'document.getElementById("answer").hidden === false && document.getElementById("question").getAttribute("aria-expanded") === "true"' }
    },
    steps: [
      {
        id: "plan", kind: "choice", title: ["اختار العنصر اللي يستقبل الضغط", "Choose what receives the click"],
        task: ["الزائر هيضغط على السؤال علشان يفتح الإجابة ويقفلها سواء بالفأرة أو بالكيبورد. أنهي عنصر HTML مناسب؟", "Visitors will activate the question to open and close the answer using a mouse or keyboard. Which HTML element fits best?"],
        options: [["فقرة نصية", "A paragraph"], ["زر", "A button"]], correct: 1,
        hint: ["في عنصر تفاعلي جاهز بيقبل الضغط بالماوس وبزري Enter وSpace.", "Pick the native interactive element that handles clicks as well as Enter and Space."],
        detailHint: ["الفقرة لعرض النص الثابت فقط، أما الزر فهو مخصّص لتنفيذ إجراء وتحديث الحالة.", "A paragraph is for static reading text, whereas a button is built for actions and state toggles."]
      },
      {
        id: "question", kind: "html", tag: "button", attribute: ["id", "question"], text: "required",
        title: ["اكتب السؤال داخل زر", "Write the question inside the button"],
        task: ["اكتب عنصر button بمعرّف id=\"question\" وبداخله نص السؤال، لأن كود JavaScript هيدوّر عليه بهذا المعرّف.", "Write a button element with id=\"question\" and the question text inside, since the JavaScript looks it up by that ID."],
        hint: ["الخاصية id=\"question\" بتتحط داخل وسم الفتح button.", "Place id=\"question\" inside the opening button tag."],
        detailHint: ["تأكد من وجود نص السؤال بين وسمَي button و/button علشان الزر ما يطلعش فاضي.", "Make sure the question text is between the button and /button tags so the button is readable."] ,
        example: ['<button id="question">هنتعلم إيه؟</button>', '<button id="question">What will we learn?</button>']
      },
      {
        id: "toggle", kind: "js", canonical: "answer.hidden = !answer.hidden;",
        title: ["بدّل بين إظهار الإجابة وإخفائها", "Toggle answer visibility"],
        task: ["المتغيّر answer جاهز داخل حدث الضغط. اعكس قيمة answer.hidden واحفظها فيها تاني.", "The answer variable is already defined inside the click handler. Flip answer.hidden and assign it back."],
        hint: ["المعامل ! بيحوّل true إلى false والعكس.", "The ! operator flips true to false and false to true."],
        detailHint: ["اكتب assignment واحد يحدّث answer.hidden بعكس قيمتها الحالية باستخدام !answer.hidden.", "Write one assignment setting answer.hidden to its negated current value: !answer.hidden."],
        example: ["answer.hidden = !answer.hidden;", "answer.hidden = !answer.hidden;"]
      },
      {
        id: "expose", kind: "js", canonical: 'button.setAttribute("aria-expanded", String(!answer.hidden));',
        title: ["خلّي حالة الزر تعبّر عن الإجابة", "Expose the answer's state on the button"],
        task: ["المتغيّران button وanswer جاهزان. بعد تبديل الظهور، اضبط الخاصية aria-expanded على button بالقيمة النصّية لحالة فتح الإجابة.", "Both button and answer are ready. After toggling visibility, call setAttribute on button to set aria-expanded to the string indicating whether the answer is open."],
        hint: ["الإجابة بتبقى ظاهرة لما !answer.hidden تساوي true، واستخدم String(...) علشان تحوّلها لنص.", "The answer is visible when !answer.hidden is true; wrap it in String(...) to pass a text value."],
        detailHint: ["استدعِ button.setAttribute بالوسيط الأول \"aria-expanded\" والوسيط الثاني String(!answer.hidden).", "Call button.setAttribute with \"aria-expanded\" as the first argument and String(!answer.hidden) as the second."],
        example: ['button.setAttribute("aria-expanded", String(!answer.hidden));', 'button.setAttribute("aria-expanded", String(!answer.hidden));']
      },
      {
        id: "try", kind: "interact", title: ["افتح الإجابة", "Open the answer"],
        task: ["اضغط على زر السؤال في المعاينة ولاحظ ظهور الإجابة تحته.", "Click the question button in the preview and watch the answer appear beneath it."],
        hint: ["الزر موجود في المعاينة أعلى الإجابة المخفية؛ اضغطه مرة واحدة.", "Click the question button in the preview once to reveal the hidden answer."],
        detailHint: ["الخطوة بتنجح لما answer.hidden تبقى false وaria-expanded على الزر تبقى \"true\".", "The step passes when answer.hidden becomes false and the button's aria-expanded becomes \"true\"."]
      }
    ]
  },
  {
    id: "ticket-total",
    title: ["حاسبة تذاكر بسيطة", "Build a ticket total calculator"],
    goal: ["اقرأ عدد التذاكر من حقل الإدخال، اضربه في 35، واعرض النتيجة داخل عنصر output بمعرّف total لما المستخدم يضغط زر =.", "Read the ticket quantity from the input, multiply by 35, and display the result inside an output element with id=\"total\" when the user presses =."],
    sketch: [["مربع إدخال", "Input box"], ["زر تنفيذ", "Action button"], ["مكان عرض", "Output area"]],
    web: {
      html: '<main><input id="quantity" type="number" min="1" value="3" aria-label="{{quantity-label}}"><button type="button" id="calculate">=</button>{{result}}</main>',
      labels: { "quantity-label": ["عدد التذاكر", "Ticket quantity"] },
      css: "output { display: block; margin-block-start: 12px; }",
      js: 'const input = document.getElementById("quantity");\nconst total = document.getElementById("total");\ndocument.getElementById("calculate").addEventListener("click", () => {\n  {{quantity}}\n  {{multiply}}\n});',
      interaction: { selector: "#calculate", check: 'Number(document.getElementById("quantity").value) > 0 && document.getElementById("total").textContent === String(Number(document.getElementById("quantity").value) * 35)' }
    },
    steps: [
      {
        id: "plan", kind: "choice", title: ["افصل المدخل عن النتيجة", "Separate the input from the result"],
        task: ["ثمن التذكرة الواحدة 35 جنيهًا. إيه القيمة اللي المستخدم بيكتبها بنفسه في الحقل؟", "One ticket costs 35. Which value does the visitor type into the field?"],
        options: [["عدد التذاكر", "Ticket quantity"], ["الإجمالي الناتج", "The calculated total"]], correct: 0,
        hint: ["المستخدم بيحدد الكمية المطلوبة، والبرنامج هو اللي بيحسب المبلغ النهائي.", "The visitor enters the amount they want, and the program computes the final price."],
        detailHint: ["الإجمالي نتيجة حسابية بتظهر بعد الضغط على =، أما المدخل فهو العدد اللي بيكتبه الزائر.", "The total is computed after pressing =, while the input is the quantity the visitor chooses."]
      },
      {
        id: "result", kind: "html", tag: "output", attribute: ["id", "total"], text: "empty",
        title: ["جهّز مكان الإجمالي", "Create a place for the total"],
        task: ["اكتب عنصر output فاضي بمعرّف id=\"total\" علشان كود JavaScript يحط جواه ناتج الحساب.", "Write an empty output element with id=\"total\" so JavaScript can display the calculated result inside it."],
        hint: ["عنصر output مخصّص لعرض نتائج الحسابات، وخليه من غير نص بين وسم الفتح والقفل.", "The output element represents a calculation result; leave its body empty between the tags."],
        detailHint: ["حط id=\"total\" داخل وسم الفتح واقفل الوسم مباشرة بـ </output> بدون مسافات أو نص.", "Put id=\"total\" inside the opening tag and close it immediately with </output> with no text inside."],
        example: ['<output id="total"></output>', '<output id="total"></output>']
      },
      {
        id: "quantity", kind: "js", canonical: "const quantity = Number(input.value);",
        title: ["اقرأ العدد كرقم", "Read the quantity as a number"],
        task: ["المتغيّر input جاهز. اقرأ input.value، حوّلها لرقم بدالة Number، واحفظها في متغيّر ثابت اسمه quantity.", "The input variable is ready. Read input.value, convert it with Number, and store it in a const named quantity."],
        hint: ["قيمة أي حقل HTML بترجع كنص، فاستخدم Number(...) علشان تتحول لرقم قبل الحساب.", "Form field values come back as strings, so wrap input.value in Number(...) before doing math."],
        detailHint: ["عرّف المتغيّر بـ const quantity = ... وحط على اليمين تحويل input.value لرقم بـ Number.", "Declare const quantity = ... and place Number(input.value) on the right side."],
        example: ["const quantity = Number(input.value);", "const quantity = Number(input.value);"]
      },
      {
        id: "multiply", kind: "js", canonical: "total.textContent = quantity * 35;",
        title: ["حط الإجمالي في مكانه", "Write the total into its output"],
        task: ["المتغيّران quantity وtotal جاهزان. اضرب quantity في 35 واعرض الناتج داخل total.textContent.", "Both quantity and total are ready. Multiply quantity by 35 and assign the result to total.textContent."],
        hint: ["استخدم خاصية textContent على العنصر total علشان تعرض ناتج الضرب.", "Assign the multiplication result to total.textContent to update the visible result."],
        detailHint: ["اكتب quantity * 35 على يمين علامة =، وtotal.textContent على شمالها.", "Put total.textContent on the left of = and quantity * 35 on the right."],
        example: ["total.textContent = quantity * 35;", "total.textContent = quantity * 35;"]
      },
      {
        id: "try", kind: "interact", title: ["شغّل الحاسبة", "Try the calculator"],
        task: ["اضغط زر = في المعاينة. لو العدد 3، المفروض يظهر 105، وتقدر تجرّب أي رقم تاني.", "Press the = button in the preview. With a quantity of 3, the total should show 105; you can try other numbers too."],
        hint: ["اضغط زر = الموجود جنب مربع العدد في المعاينة.", "Click the = button next to the number field in the preview."],
        detailHint: ["الخطوة بتتحقق إن الإجمالي المعروض بيساوي العدد المكتوب مضروب في 35.", "This step checks that the displayed output equals the entered quantity multiplied by 35."]
      }
    ]
  }
];
