export type BuildPair = [string, string];

export interface BuildDecision {
  prompt: BuildPair;
  options: BuildPair[];
  correct: number;
  retry: BuildPair;
}

export interface BuildStep {
  id: string;
  phase: "plan" | "html" | "css" | "js";
  kind: "choice" | "html" | "css" | "js" | "preview";
  title: BuildPair;
  task: BuildPair;
  done: BuildPair;
  hint?: BuildPair;
  example?: BuildPair;
  edit?: BuildPair;
  starter?: string;
  choices?: BuildPair[];
  retry?: BuildPair;
  decision?: BuildDecision;
  tag?: string;
  attribute?: [string, string];
  text?: "empty" | "required";
  property?: string;
  unit?: "%" | "px";
  range?: [number, number];
  allowed?: string[];
}

export const buildPhases: Readonly<Record<BuildStep["phase"], BuildPair>> = {
  plan: ["خطّط", "Plan"],
  html: ["HTML", "HTML"],
  css: ["CSS", "CSS"],
  js: ["JavaScript", "JavaScript"]
};

export const buildSteps: readonly BuildStep[] = [
  {
    id: "outline", phase: "plan", kind: "choice",
    title: ["رتّب اللي الزائر محتاج يشوفه", "Put the visitor’s information in order"],
    task: ["الزائر عايز يعرف اسم الورشة وميعادها، وبعدها يفتح التفاصيل. يقرأ إيه الأول؟", "The visitor wants the workshop name and time, then the details. What should they read first?"],
    choices: [["العنوان ← الموعد ← زر التفاصيل", "Title → Time → Details button"], ["زر التفاصيل ← الموعد ← العنوان", "Details button → Time → Title"]],
    retry: ["خلّي الزائر يعرف دي دعوة لإيه قبل ما تطلب منه يضغط.", "Let the visitor identify the workshop before asking them to click."],
    done: ["دلوقتي عندك ترتيب صفحة قبل أي سطر كود.", "You have the page order before writing any code."]
  },
  {
    id: "container", phase: "html", kind: "html", tag: "main", attribute: ["class", "invite"], text: "empty",
    title: ["اجمع أجزاء الدعوة في مكان واحد", "Give the invitation one container"],
    task: ["يا كمبيوتر، اعمل حاوية فاضية اسمها invite. هنضيف جواها كل أجزاء الدعوة واحدة واحدة.", "Create an empty container called invite. We’ll add the parts one at a time."],
    hint: ["استخدم main. الكلاس invite هيساعدك تختار البطاقة كلها لما تيجي تنسّقها.", "Use main. The invite class lets you select the whole card when you style it."],
    example: ['<main class="invite"></main>', '<main class="invite"></main>'],
    done: ["الحاوية جاهزة. العنصر الفاضي مش بيعرض نص، والخريطة بتبيّن مكانه.", "The empty container is ready. The diagram shows its place."]
  },
  {
    id: "title", phase: "html", kind: "html", tag: "h1", text: "required",
    title: ["اكتب عنوان الورشة", "Write the workshop title"],
    task: ["يا كمبيوتر، حط اسم الورشة كعنوان رئيسي في أول البطاقة. اختار الاسم اللي تحبه.", "Add the workshop name as the first thing in the card. Pick a name you like."],
    hint: ["h1 مناسب لأهم عنوان في الصفحة.", "Use h1 for the page’s main heading."],
    example: ["<h1>ورشة بناء الصفحات</h1>", "<h1>Build a Web Page</h1>"],
    done: ["العنوان ظهر. دي طريقة المتصفح العادية في عرض h1.", "The heading appears with the browser’s default h1 styling."]
  },
  {
    id: "time", phase: "html", kind: "html", tag: "p", text: "required",
    title: ["حط الميعاد تحت العنوان", "Put the time below the title"],
    task: ["يا كمبيوتر، ضيف سطرًا يوضح إمتى الورشة. ترتيب السطور جوا الحاوية هو ترتيب ظهورها.", "Add one line for the workshop time. The order inside the container is the order visitors see."],
    hint: ["استخدم فقرة p للميعاد.", "Use a p element for the time."],
    example: ["<p>الجمعة، الساعة ٦ مساءً</p>", "<p>Friday at 6 PM</p>"],
    done: ["الميعاد بقى تحت العنوان لأنك كتبته بعده.", "The time appears below the heading because it comes next in the HTML."]
  },
  {
    id: "button", phase: "html", kind: "html", tag: "button", attribute: ["id", "details-button"], text: "required",
    title: ["ضيف زر التفاصيل", "Add the details button"],
    task: ["يا كمبيوتر، اعرض زر بعد الميعاد وادّيه المعرّف details-button، علشان نوصله بالضغط بعدين.", "Add a button after the time and give it the ID details-button so we can wire it up later."],
    hint: ["استخدم button واكتب id داخل وسم الفتح. النص بين الوسمين هو اسم الزر.", "Use button and put its id in the opening tag. The text between the tags names the button."],
    example: ['<button id="details-button">التفاصيل</button>', '<button id="details-button">Details</button>'],
    done: ["الزر ظهر في المكان اللي خططت له.", "The button is now where you planned it."]
  },
  {
    id: "message-slot", phase: "html", kind: "html", tag: "p", attribute: ["id", "details-message"], text: "empty",
    title: ["جهّز مكان التفاصيل", "Leave a spot for the details"],
    task: ["يا كمبيوتر، ضيف فقرة فاضية بعد الزر بمعرّف details-message. دي الفقرة اللي هنكتب فيها مكان الورشة بعد الضغط.", "Add an empty paragraph after the button with the ID details-message. We’ll fill it with the location after a click."],
    hint: ["ضع id في وسم p واترك بين الوسمين فاضيًا.", "Put the id in the p tag and leave the paragraph empty."],
    example: ['<p id="details-message"></p>', '<p id="details-message"></p>'],
    done: ["البنية اكتملت من الكود اللي كتبته. شوف الصفحة قبل التنسيق.", "Your HTML structure is complete. Look at the page before you style it."]
  },
  {
    id: "width", phase: "css", kind: "css", property: "max-width", unit: "%", range: [65, 85],
    title: ["خلّي البطاقة أضيق من الصفحة", "Make the card narrower than the page"],
    task: ["البطاقة دلوقتي واخدة عرض الصفحة كله. القرار الأول هو تحديد مساحة البطاقة.", "The card currently stretches across the page. First decide how much space the card should take."],
    decision: {
      prompt: ["هتغيّر حجم إيه؟", "What are you trying to size?"],
      options: [["حروف العنوان", "The heading letters"], ["البطاقة كلها", "The whole card"]],
      correct: 1,
      retry: ["بص على حدود الحاوية. المطلوب تحجيم المساحة اللي بتجمع الأجزاء.", "Look at the container outline. Size the box that holds the parts."]
    },
    edit: ["ابدأ بـ ٨٠٪ من مساحة الصفحة. اكتب max-width بقيمة بين ٦٥٪ و٨٥٪.", "Start at 80% of the available page width. Write max-width with a value from 65% to 85%."],
    hint: ["النسبة بتتغير مع عرض الصفحة. حط علامة % بعد الرقم.", "Use a percentage so the limit scales with the page. Put % after the number."],
    example: ["max-width: 80%;", "max-width: 80%;"],
    done: ["بقى فيه فراغ خارج البطاقة. في الخطوة الجاية هنقرر مكانه.", "There’s free space outside the card. Next you’ll decide where it goes."]
  },
  {
    id: "center", phase: "css", kind: "css", property: "margin-inline", allowed: ["auto", "auto auto"],
    title: ["حرّك البطاقة نفسها للمنتصف", "Center the card itself"],
    task: ["بعد ما البطاقة بقت أضيق، بص على الفراغ اللي على الجانبين.", "Now that the card is narrower, look at the space on its sides."],
    decision: {
      prompt: ["مكان الفراغ اللي هتوزّعه فين؟", "Where is the space you need to distribute?"],
      options: [["برّه حدود البطاقة", "Outside the card"], ["بين النصوص جوّه البطاقة", "Between the lines inside"]],
      correct: 0,
      retry: ["توسيط البطاقة بيحرك الحاوية كلها. راقب الفراغ على جانبي حدودها.", "Centering the card moves the whole box. Look at the space beside its edges."]
    },
    edit: ["خلّي الهامش الأفقي للبطاقة auto بكتابة margin-inline.", "Set the card’s inline margins to auto."],
    hint: ["margin-inline بيضبط المسافة الخارجية على الجانبين مع اتجاه العربي والإنجليزي.", "margin-inline controls the outer space on both sides in Arabic and English."],
    example: ["margin-inline: auto;", "margin-inline: auto;"],
    done: ["الفراغ بقى متوزع على الجانبين. البطاقة في المنتصف.", "The side margins share the extra space. The card is centered."]
  },
  {
    id: "sizing", phase: "css", kind: "css", property: "box-sizing", allowed: ["border-box"],
    title: ["ثبّت عرض البطاقة قبل إضافة فراغ داخلي", "Keep the set width when you add padding"],
    task: ["هنضيف فراغ داخل الحواف. خلّي العرض اللي حددته يشمل الحواف والفراغ ده.", "We’ll add space inside the edges. Make the width you set include that space."],
    edit: ["اضبط box-sizing على border-box في البطاقة.", "Set box-sizing to border-box on the card."],
    hint: ["مع border-box، زيادة الفراغ الداخلي بتقلل المساحة المتاحة للمحتوى جوّه العرض المحدد.", "With border-box, more padding takes space inside the width you set."],
    example: ["box-sizing: border-box;", "box-sizing: border-box;"],
    done: ["العرض مقاس من الحافة للحافة. جاهز تضيف الفراغ الداخلي.", "The width now includes the edges, ready for padding."]
  },
  {
    id: "padding", phase: "css", kind: "css", property: "padding", unit: "px", range: [12, 24],
    title: ["ابعد الكلام عن حافة البطاقة", "Move the content away from the edge"],
    task: ["النص قريب من حافة الحاوية. عايز مساحة تتنفس جوّه البطاقة.", "The text is close to the edge. Give it some room inside the card."],
    decision: {
      prompt: ["تحتاج تزود فراغ فين؟", "Where do you need the extra space?"],
      options: [["بين البطاقة والصفحة", "Between the card and the page"], ["بين الحافة والمحتوى جوّاها", "Between the edge and its content"]],
      correct: 1,
      retry: ["بص على المسافة بين أول حرف وحدّ البطاقة. ده فراغ داخل الحاوية.", "Find the distance from the first letter to the card outline. That space is inside the box."]
    },
    edit: ["جرّب padding بقيمة ١٦px. الهدف مساحة من ١٢px إلى ٢٤px.", "Try 16px of padding. The target is 12px to 24px."],
    hint: ["قيمة padding واحدة بتضيف نفس الفراغ داخل الحواف الأربع.", "One padding value puts the same space inside all four edges."],
    example: ["padding: 16px;", "padding: 16px;"],
    done: ["قارن المسافة بين النص والحافة في «قبل» و«بعد».", "Compare the text-to-edge distance before and after."]
  },
  {
    id: "background", phase: "css", kind: "css", property: "background-color",
    title: ["اظهر حدود المجموعة بلون هادي", "Use a subtle color to show the group"],
    task: ["العنوان والميعاد والزر ينتموا لنفس الدعوة. لون واحد وراءهم يخلي التجميع واضح.", "The heading, time, and button belong together. One background behind them makes the group visible."],
    edit: ["اكتب background-color بلون سداسي فاتح من اختيارك.", "Set background-color to a light hex color of your choice."],
    hint: ["جرّب #eaf6ed. غيّر الخاصية دي فقط وراقب حدود البطاقة.", "Try #eaf6ed. Change just this property and watch the card boundaries."],
    example: ["background-color: #eaf6ed;", "background-color: #eaf6ed;"],
    done: ["اللون بيحدد مساحة المجموعة. ترتيب العناصر زي اللي حددته في البداية.", "The color shows the group, and the parts follow the order you planned."]
  },
  {
    id: "adjust", phase: "css", kind: "css", property: "padding", unit: "px",
    title: ["ظبّط المسافة بقيمة واحدة", "Refine the spacing with one change"],
    task: ["عايز البطاقة تبقى أهدى على شاشة صغيرة. صغّر المسافة الداخلية وراقب قرب المحتوى من الحافة.", "Make the card a little more compact on a small screen. Reduce the inner space and observe the content moving toward the edge."],
    edit: ["اكتب padding بقيمة أصغر من اختيارك السابق، على الأقل ٨px.", "Choose a padding value smaller than your previous one and at least 8px."],
    hint: ["شوف قيمة «قبل» تحت المعاينة وانقص منها ٤px كبداية.", "Look at the Before value below the preview. Try reducing it by 4px."],
    done: ["حدّدت المشكلة، غيّرت قيمة واحدة، وقارنت الأثر. كرّر نفس الطريقة مع أي تنسيق.", "You spotted a problem, changed one value, and compared the effect."]
  },
  {
    id: "js-button", phase: "js", kind: "js",
    title: ["عرّف JavaScript على الزر", "Find the button in JavaScript"],
    task: ["يا كمبيوتر، دور على الزر اللي معرّفه details-button وخزّنه في اسم button.", "Find details-button and keep it in a variable named button."],
    hint: ["اكتب المعرّف مع # لما تستخدم document.querySelector.", "Prefix the ID with # when using document.querySelector."],
    example: ['const button = document.querySelector("#details-button");', 'const button = document.querySelector("#details-button");'],
    done: ["استخدمت المعرّف اللي كتبته في HTML علشان تحدد نفس الزر.", "The ID you wrote in HTML now identifies that same button in JavaScript."]
  },
  {
    id: "js-message", phase: "js", kind: "js",
    title: ["حدّد الفقرة اللي هتستقبل التفاصيل", "Find the paragraph that will show the details"],
    task: ["يا كمبيوتر، دور على details-message وخزّنها في اسم message.", "Find details-message and keep it in a variable named message."],
    hint: ["كرّر نفس طريقة تحديد الزر مرة واحدة. بدّل الاسم والمعرّف.", "Reuse the button’s lookup pattern with the paragraph’s name and ID."],
    example: ['const message = document.querySelector("#details-message");', 'const message = document.querySelector("#details-message");'],
    done: ["عندك الزر اللي يستقبل الضغط، والفقرة اللي تستقبل النص.", "You have the button that receives the click and the paragraph that receives the text."]
  },
  {
    id: "event", phase: "js", kind: "js",
    title: ["اختار إمتى يبدأ التفاعل", "Choose when the interaction happens"],
    task: ["يا كمبيوتر، استنّى نقرة على button. كمّل اسم الحدث بين علامتَي التنصيص.", "Wait for the visitor to click button. Fill in the event name between the quotes."],
    starter: 'button.addEventListener("", () => {});',
    hint: ["في المتصفح اسم حدث الضغط على الزر هو click.", "The browser’s button-press event is called click."],
    example: ['button.addEventListener("click", () => {});', 'button.addEventListener("click", () => {});'],
    done: ["الزر بقى مستني الضغط. الخطوة الجاية تحدد اللي هيحصل.", "The button listens for a click. Next you’ll tell it what to do."]
  },
  {
    id: "show", phase: "js", kind: "js",
    title: ["خلّي النقرة تظهر مكان الورشة", "Show the workshop location on click"],
    task: ["يا كمبيوتر، لما الزر يتضغط، حط نص المكان في message. اكتب سطر التغيير اللي هيشتغل جوّه الحدث.", "When the visitor clicks, put the location in message. Write the line that goes inside the event handler."],
    starter: 'message.textContent = "";',
    hint: ["textContent بيكتب النص جوّه الفقرة. سمّي مكانًا بسيطًا بين علامتَي التنصيص.", "textContent writes the paragraph text. Put a short location between the quotes."],
    example: ['message.textContent = "المكان: القاعة الرئيسية";', 'message.textContent = "Location: Main hall";'],
    done: ["نفس الزر اللي بنيته بـ HTML بقى يشغّل السطر لما يتضغط.", "The HTML button you built now runs that line when clicked."]
  },
  {
    id: "try", phase: "js", kind: "preview",
    title: ["جرّب الزر زي الزائر", "Try the button as a visitor"],
    task: ["اضغط زر التفاصيل في المعاينة. تأكد إن مكان الورشة ظهر تحت الزر.", "Press the details button in the preview. Check that the location appears below it."],
    done: ["ظهرت التفاصيل من الكود بتاعك. الصفحة اكتملت.", "Your code showed the details. The page is complete."]
  }
];
