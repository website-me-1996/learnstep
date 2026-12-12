export const webLabs = [
  {
    id: "reading-card",
    title: ["بطاقة كتاب سهلة القراءة", "Build a readable book card"],
    goal: ["رتّب عنوان الكتاب ووصفه، واضبط قراءة الوصف الطويل.", "Arrange a book title and description, then make the description easier to read."],
    sketch: [["عنوان الكتاب", "Book title"], ["وصف على سطرين", "Two-line description"]],
    web: { html: '<article class="book">{{heading}}{{description}}</article>' },
    steps: [
      {
        id: "plan", kind: "choice", title: ["رتّب اللي القارئ يشوفه", "Decide what the reader sees first"],
        task: ["القارئ بيدوّر على اسم كتاب. إيه أول عنصر في البطاقة؟", "The reader is looking for a book by name. What comes first?"],
        options: [["وصف الكتاب", "The description"], ["عنوان الكتاب", "The book title"]], correct: 1,
        hint: ["خلّي العين تلاقي اسم الكتاب بسرعة.", "Let the eye find the book name quickly."]
      },
      {
        id: "heading", kind: "html", tag: "h2", text: "required",
        title: ["حط اسم الكتاب في العنوان", "Add the book title"],
        task: ["اكتب عنوان البطاقة بعنصر h2. اختار اسم كتاب من عندك.", "Use an h2 for the card title. Choose any book name."],
        hint: ["النص بين وسمَي h2 هو اسم الكتاب.", "Put the book name between the h2 tags."],
        example: ["<h2>أول خطوات الويب</h2>", "<h2>First Steps on the Web</h2>"]
      },
      {
        id: "description", kind: "html", tag: "p", text: "required",
        title: ["اكتب وصف الكتاب", "Write a book description"],
        task: ["ضيف وصفًا بعنصر p. خلّيه جملة طويلة كفاية علشان تشوف السطر لما يلف.", "Add a description in a p. Make it long enough to see a line wrap."],
        hint: ["الفقرة جزء من نفس البطاقة اللي فيها العنوان.", "The paragraph goes in the same card as the title."],
        example: ["<p>دليل صغير يشرح ازاي تبني أول صفحة، وتجرّب كل تغيير قبل ما تكمل.</p>", "<p>A short guide to building your first page and previewing each change as you go.</p>"]
      },
      {
        id: "leading", kind: "css", selector: ".book p", property: "line-height", allowed: ["1.5", "1.6", "1.75", "1.8", "2"],
        measure: { property: "line-height", label: ["ارتفاع السطر", "Line height"] },
        title: ["افتح مساحة بين سطور الوصف", "Give the description's lines space"],
        task: ["شوف سطور الفقرة. زوّد المسافة بينها بقيمة line-height مثل 1.75.", "Look at the paragraph's lines. Give them more room with a line-height like 1.75."],
        hint: ["الرقم 1.75 بيخلّي ارتفاع السطر 1.75 مرة من حجم الخط.", "A unitless 1.75 makes the line height 1.75 times the font size."],
        example: ["line-height: 1.75;", "line-height: 1.75;"]
      }
    ]
  },
  {
    id: "responsive-shelf",
    title: ["رف بطاقات يتأقلم مع الشاشة", "Build a responsive card shelf"],
    goal: ["حوّل قائمة ورش لأعمدة مرنة، وشوف الأعمدة وهي بتتوزّع.", "Turn a workshop list into flexible columns and watch them fit the viewport."],
    sketch: [["ورشة HTML", "HTML workshop"], ["ورشة CSS", "CSS workshop"], ["ورشة JavaScript", "JavaScript workshop"]],
    web: {
      html: '<ul class="shelf">{{card}}<li>CSS</li><li>JavaScript</li></ul>',
      css: ".shelf { padding: 0; list-style: none; } .shelf li { padding: 8px; border: 1px solid #81ab96; border-radius: 6px; }"
    },
    steps: [
      {
        id: "plan", kind: "choice", title: ["حدّد العنصر اللي بيتكرر", "Identify the repeated element"],
        task: ["عايز تعرض كذا ورشة في رف واحد. مين اللي هيتكرر جوّه الرف؟", "You want several workshops on one shelf. What repeats inside the shelf?"],
        options: [["بطاقة لكل ورشة", "One card for each workshop"], ["الرف الكامل لكل ورشة", "The entire shelf for each workshop"]], correct: 0,
        hint: ["الحاوية واحدة وجواها كل الورش.", "One container holds the workshops."]
      },
      {
        id: "card", kind: "html", tag: "li", text: "required",
        title: ["ضيف أول ورشة", "Add the first workshop"],
        task: ["اكتب عنصر li واحد باسم ورشة. هيتضاف قبل الورشتين اللي في القائمة.", "Write one li with a workshop name. It will appear before the other two."],
        hint: ["عنصر li يمثل جزءًا واحدًا من القائمة.", "An li represents one item in the list."],
        example: ["<li>HTML</li>", "<li>HTML</li>"]
      },
      {
        id: "layout", kind: "css", selector: ".shelf", property: "display", allowed: ["grid"],
        measure: { property: "display", label: ["طريقة توزيع الرف", "Shelf layout"] },
        title: ["جهّز الرف للأعمدة", "Prepare the shelf for columns"],
        task: ["خلّي الحاوية .shelf تشتغل بنظام Grid.", "Make .shelf use a grid layout."],
        hint: ["اكتب display على الحاوية اللي شايلة كل البطاقات.", "Set display on the container that holds the cards."],
        example: ["display: grid;", "display: grid;"]
      },
      {
        id: "columns", kind: "css", selector: ".shelf", property: "grid-template-columns",
        allowed: ["repeat(auto-fit, minmax(120px, 1fr))", "repeat(auto-fit,minmax(120px,1fr))", "repeat(auto-fit, minmax(120px,1fr))", "repeat(auto-fit,minmax(120px, 1fr))"],
        measure: { property: "grid-template-columns", label: ["عرض الأعمدة", "Column widths"] },
        title: ["خلّي عدد الأعمدة يتغيّر مع المساحة", "Let the available space decide the column count"],
        task: ["عايز كل بطاقة تبقى 120px على الأقل. استخدم auto-fit علشان الرف يلف البطاقات تلقائيًا.", "Give each card at least 120px. Use auto-fit so cards wrap when they run out of room."],
        hint: ["minmax بيبدأ من عرض أدنى ويخلّي البطاقة تستفيد من المساحة الفاضية.", "minmax sets a minimum width and lets a card share the extra space."],
        example: ["grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));", "grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));"]
      },
      {
        id: "gap", kind: "css", selector: ".shelf", property: "gap", unit: "px", range: [8, 18],
        measure: { property: "gap", label: ["المسافة بين البطاقات", "Space between cards"] },
        title: ["افصل البطاقات اللي جنب بعض", "Separate adjacent cards"],
        task: ["أضف مسافة واحدة بين البطاقات. اختار gap من 8px إلى 18px.", "Add one shared gap between the cards. Choose a value from 8px to 18px."],
        hint: ["gap بيتكتب على الرف ويظهر بين البطاقات.", "Set gap on the shelf to create space between its cards."],
        example: ["gap: 12px;", "gap: 12px;"]
      }
    ]
  },
  {
    id: "form-label",
    title: ["حقل تسجيل باسم واضح", "Build a labeled registration field"],
    goal: ["اربط عنوان الحقل بالإدخال، وشوف المؤشر ينتقل إليه لما تضغط العنوان.", "Connect a field label to its input and see focus move there when you press the label."],
    sketch: [["عنوان الحقل", "Field label"], ["مكان كتابة البريد", "Email input"]],
    web: {
      html: '<div class="field">{{label}}<input type="email" id="email" autocomplete="off"></div>',
      interaction: { selector: 'label[for="email"]', check: 'document.activeElement === document.getElementById("email")' }
    },
    steps: [
      {
        id: "plan", kind: "choice", title: ["خلّي اسم الحقل ظاهر أثناء الكتابة", "Keep the field name visible while typing"],
        task: ["بعد أول حرف، عايز المستخدم يفضل شايف إن المطلوب بريده. تحط الاسم فين؟", "After the first keystroke, the user should still know the field asks for email. Where does the name belong?"],
        options: [["في عنوان ظاهر بجانب الحقل", "A visible label beside the input"], ["في النص اللي بيختفي عند الكتابة", "The placeholder that disappears"]], correct: 0,
        hint: ["خلّي اسم الحقل في عنصر له نص دائم.", "Give the field a permanent text label."]
      },
      {
        id: "label", kind: "html", tag: "label", attribute: ["for", "email"], text: "required",
        title: ["اربط اسم الحقل بالمدخل", "Connect the label to the field"],
        task: ["اكتب label لها for بقيمة email، نفس id بتاع الحقل.", "Write a label with for set to email, the input's ID."],
        hint: ["الربط يحصل لما for في label يطابق id في input.", "The label's for value should match the input's id."],
        example: ['<label for="email">البريد الإلكتروني</label>', '<label for="email">Email address</label>']
      },
      {
        id: "layout", kind: "css", selector: ".field label", property: "display", allowed: ["block"],
        measure: { property: "display", label: ["عرض عنوان الحقل", "Label display"] },
        title: ["خلّي الاسم فوق الحقل", "Place the label above the input"],
        task: ["خصّص سطرًا لعنوان الحقل بقيمة display مناسبة.", "Give the label its own line using display."],
        hint: ["display: block بيخلي عنوان الحقل يبدأ في سطر مستقل.", "display: block gives the label a line of its own."],
        example: ["display: block;", "display: block;"]
      },
      {
        id: "try", kind: "interact", title: ["جرّب الضغط على اسم الحقل", "Try pressing the field label"],
        task: ["اضغط اسم الحقل في المعاينة وراقب المؤشر وهو ينتقل لحقل البريد.", "Click the label in the preview and watch focus move to the email input."]
      }
    ]
  },
  {
    id: "faq",
    title: ["سؤال شائع يفتح إجابته", "Build an expandable FAQ"],
    goal: ["ابنِ زر السؤال وخلّيه يبدّل ظهور الإجابة ويعبّر عن حالتها.", "Build the question button, toggle its answer, and expose the expanded state."],
    sketch: [["زر السؤال", "Question button"], ["إجابة تظهر عند الضغط", "Answer revealed on click"]],
    web: {
      html: '<section class="faq">{{question}}<p id="answer" hidden>HTML · CSS · JavaScript</p></section>',
      js: 'const button = document.getElementById("question");\nconst answer = document.getElementById("answer");\nbutton?.setAttribute("aria-expanded", "false");\nbutton?.addEventListener("click", () => {\n  {{toggle}}\n  {{expose}}\n});',
      interaction: { selector: "#question", check: 'document.getElementById("answer").hidden === false && document.getElementById("question").getAttribute("aria-expanded") === "true"' }
    },
    steps: [
      {
        id: "plan", kind: "choice", title: ["اختار العنصر اللي يستقبل الضغط", "Choose what receives the click"],
        task: ["الزائر هيضغط السؤال ليفتح إجابة. عنصر إيه مناسب لاستقبال الضغط والكيبورد؟", "A visitor presses the question to reveal an answer. Which element supports clicking and keyboard activation?"],
        options: [["فقرة نصية", "A paragraph"], ["زر", "A button"]], correct: 1,
        hint: ["الزر ليه سلوك ضغط جاهز بالفأرة والكيبورد.", "Buttons already support pointer and keyboard activation."]
      },
      {
        id: "question", kind: "html", tag: "button", attribute: ["id", "question"], text: "required",
        title: ["اكتب السؤال داخل زر", "Write the question inside the button"],
        task: ["اكتب button بمعرّف question. حط نص السؤال بين الوسمين.", "Write a button with the ID question. Put the question inside the tags."],
        hint: ["هنستخدم question علشان JavaScript توصل لنفس الزر.", "JavaScript will use question to look up this button."],
        example: ['<button id="question">هنتعلم إيه؟</button>', '<button id="question">What will we learn?</button>']
      },
      {
        id: "toggle", kind: "js", canonical: "answer.hidden = !answer.hidden;",
        title: ["بدّل بين إظهار الإجابة وإخفائها", "Toggle answer visibility"],
        task: ["داخل حدث الضغط، خلّي answer.hidden تاخد عكس قيمتها الحالية.", "Inside the click handler, set answer.hidden to the opposite of its current value."],
        hint: ["علامة ! بتقلب true وfalse. احفظ عكس الحالة في نفس الخاصية.", "The ! operator flips true and false. Save the opposite in the same property."],
        example: ["answer.hidden = !answer.hidden;", "answer.hidden = !answer.hidden;"]
      },
      {
        id: "expose", kind: "js", canonical: 'button.setAttribute("aria-expanded", String(!answer.hidden));',
        title: ["خلّي حالة الزر تعبّر عن الإجابة", "Expose the answer's state on the button"],
        task: ["بعد تبديل الظهور، اضبط aria-expanded على الزر بقيمة نصّية تمثل هل الإجابة ظاهرة.", "After toggling visibility, set the button's aria-expanded to text that says whether the answer is visible."],
        hint: ["الإجابة ظاهرة لو !answer.hidden قيمتها true. استخدم String علشان تحولها لنص.", "The answer is visible when !answer.hidden is true. Use String to convert it to text."],
        example: ['button.setAttribute("aria-expanded", String(!answer.hidden));', 'button.setAttribute("aria-expanded", String(!answer.hidden));']
      },
      {
        id: "try", kind: "interact", title: ["افتح الإجابة", "Open the answer"],
        task: ["جرّب زر السؤال في المعاينة. الإجابة هتظهر تحت نفس الزر.", "Try the question button in the preview. The answer should appear below it."]
      }
    ]
  },
  {
    id: "ticket-total",
    title: ["حاسبة تذاكر بسيطة", "Build a ticket total calculator"],
    goal: ["حوّل عدد التذاكر من حقل الإدخال لإجمالي بيتغيّر بالضغط.", "Turn a quantity input into a total that updates on click."],
    sketch: [["عدد التذاكر", "Quantity"], ["احسب", "Calculate"], ["الإجمالي", "Total"]],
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
        task: ["ثمن التذكرة 35 جنيهًا. إيه الحاجة اللي الزائر هيكتبها؟", "One ticket costs 35. What does the visitor enter?"],
        options: [["عدد التذاكر", "Ticket quantity"], ["الإجمالي الناتج", "The calculated total"]], correct: 0,
        hint: ["المستخدم بيحدد حاجته، والبرنامج بيحسب الإجمالي.", "The visitor picks the quantity and the program computes the total."]
      },
      {
        id: "result", kind: "html", tag: "output", attribute: ["id", "total"], text: "empty",
        title: ["جهّز مكان الإجمالي", "Create a place for the total"],
        task: ["اكتب output فاضي بمعرّف total. ده مكان النتيجة.", "Write an empty output with the ID total. It will hold the result."],
        hint: ["عنصر output مناسب لنتيجة حساب في الصفحة.", "The output element represents a calculation result."],
        example: ['<output id="total"></output>', '<output id="total"></output>']
      },
      {
        id: "quantity", kind: "js", canonical: "const quantity = Number(input.value);",
        title: ["اقرأ العدد كرقم", "Read the quantity as a number"],
        task: ["اقرأ input.value وحوّلها لرقم باسم quantity.", "Read input.value, convert it to a number, and call it quantity."],
        hint: ["Number بتحوّل القيمة اللي دخلت من الحقل لرقم.", "Number converts the input value to a number."],
        example: ["const quantity = Number(input.value);", "const quantity = Number(input.value);"]
      },
      {
        id: "multiply", kind: "js", canonical: "total.textContent = quantity * 35;",
        title: ["حط الإجمالي في مكانه", "Write the total into its output"],
        task: ["اضرب quantity في 35 وحط الناتج في total.textContent.", "Multiply quantity by 35 and put the result in total.textContent."],
        hint: ["المطلوب حساب واحد داخل حدث الضغط.", "One calculation runs in the click handler."],
        example: ["total.textContent = quantity * 35;", "total.textContent = quantity * 35;"]
      },
      {
        id: "try", kind: "interact", title: ["شغّل الحاسبة", "Try the calculator"],
        task: ["اضغط زر = في المعاينة. لو العدد 3، الإجمالي يبقى 105. جرّب عددًا تاني لو حابب.", "Press = in the preview. With a quantity of 3, the total is 105. You can also try another number."]
      }
    ]
  }
];
