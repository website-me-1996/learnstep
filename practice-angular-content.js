import { shortPractice } from "./practice-exercise.js";

const groups = [
  {
    topic: "angular-types", level: "beginner",
    concept: ["نوع يصف قيمة واحدة", "A type that describes a value"],
    detail: ["ضع النوع بعد اسم المتغيّر والنقطتين. القيمة بعد =.", "Put the type after the name and a colon. The value follows =."],
    drills: [
      ["typed-title", ["عنوان من نوع string", "Declare a string title"], ['عرّف const title من نوع string وقيمته "Workshop".', 'Declare const title: string with value "Workshop".'], 'const title: string = "Workshop";'],
      ["typed-price", ["سعر من نوع number", "Declare a numeric price"], ["عرّف const price من نوع number وقيمته 35.", "Declare const price: number with value 35."], "const price: number = 35;"],
      ["typed-flag", ["حالة منطقية", "Declare a boolean state"], ["عرّف const ready من نوع boolean وقيمته false.", "Declare const ready: boolean with value false."], "const ready: boolean = false;"],
      ["typed-array", ["قائمة أسماء بنوع محدّد", "Type an array of names"], ['عرّف const rooms من نوع string[] فيها "East" ثم "West".', 'Declare const rooms: string[] holding "East" then "West".'], 'const rooms: string[] = ["East", "West"];'],
      ["reading-tuple", ["زوج اسم ودرجة", "Type a name-and-score tuple"], ['عرّف const row من نوع [string, number] وقيمته "Nour"، 90.', 'Declare const row as [string, number] with values "Nour" and 90.'], 'const row: [string, number] = ["Nour", 90];'],
      ["literal-mode", ["حصّر الوضع في قيمتين", "Restrict a mode to two literals"], ['عرّف type Mode كاتحاد "view" أو "edit"، بالترتيب ده.', 'Define type Mode as the union of "view" then "edit".'], 'type Mode = "view" | "edit";'],
      ["optional-name", ["اسم ممكن يكون ناقص", "Provide a fallback for a nullable name"], ['عرّف const label من name، واستخدم ?? مع "Guest" كبديل.', 'Declare const label from name with ?? and fallback "Guest".'], 'const label = name ?? "Guest";', 'declare const name: string | null;\n{{edit}}']
    ]
  },
  {
    topic: "angular-models", level: "beginner",
    concept: ["شكل واضح للبيانات قبل ربطها بالمكوّن", "A clear data shape before binding it to a component"],
    detail: ["افصل شكل القيمة عن المكان اللي هيعرضها. اكتب النوع أو التوقيع أولًا.", "Separate the data shape from its display. Start with the type or signature."],
    drills: [
      ["movie-interface", ["شكل ثابت لعنصر فيلم", "Define a movie interface"], ["اكتب interface Movie فيها id: number ثم title: string.", "Write an interface Movie with id: number then title: string."], "interface Movie { id: number; title: string; }"],
      ["optional-property", ["خاصية اختيارية", "Make a property optional"], ["جوّه Profile، عرّف nickname الاختياري من نوع string.", "Inside Profile, declare the optional string property nickname."], "nickname?: string;", "interface Profile {\n    {{edit}}\n}"],
      ["readonly-property", ["معرّف للقراءة فقط", "Make an ID read-only"], ["جوّه Row، عرّف id رقم وreadonly.", "Inside Row, declare readonly numeric id."], "readonly id: number;", "interface Row {\n    {{edit}}\n}"],
      ["generic-response", ["استجابة بنوع حمولة متغيّر", "Define a generic response type"], ["اكتب type Result<T> ككائن data من نوع T.", "Define Result<T> as an object type with data of type T."], "type Result<T> = { data: T };"],
      ["typed-function", ["دالة بتوقيع رقمي", "Define a numeric function signature"], ["عرّف function double بمعامل value: number وترجع number، وجسمها return value * 2.", "Define function double with parameter value: number, returning number and returning value * 2."], "function double(value: number): number { return value * 2; }"],
      ["narrowed-type", ["فرّق بين أرقام ونصوص", "Narrow a union with typeof"], ['اطبع value باستخدام console.log بس لما نوعها "number". استخدم if وtypeof و===.', 'Use if, typeof, and === to log value only when its type is "number".'], 'if (typeof value === "number") { console.log(value); }', "declare const value: string | number;\n{{edit}}"],
      ["readonly-list", ["قائمة أرقام للقراءة فقط", "Declare an immutable array type"], ["عرّف const ids من نوع readonly number[] بالقيم 1 و2.", "Declare const ids as readonly number[] with values 1 and 2."], "const ids: readonly number[] = [1, 2];"]
    ]
  },
  {
    topic: "angular-components", level: "beginner",
    concept: ["بيانات تعريف المكوّن وقالب العرض", "Component metadata and its template"],
    detail: ["مكان السطر في كائن الإعدادات داخل @Component.", "Place the requested line in the metadata object inside @Component."],
    drills: [
      ["component-selector", ["اسم عنصر المكوّن", "Name a component selector"], ['اكتب سطر selector بقيمة "app-card" مع فاصلة.', 'Write the selector entry with value "app-card" and a trailing comma.'], 'selector: "app-card",', "@Component({\n    {{edit}}\n    template: '<p>Card</p>'\n})\nexport class Card {}"],
      ["inline-template", ["قالب قصير داخل المكوّن", "Add an inline template"], ['اكتب خاصية template وقيمتها <p>Hello</p> مع فاصلة.', 'Write template set to the markup <p>Hello</p> with a trailing comma.'], 'template: "<p>Hello</p>",', "@Component({ selector: 'app-hello',\n    {{edit}}\n})\nexport class Hello {}"],
      ["template-file", ["ربط ملف القالب", "Link an external component template"], ['اكتب templateUrl بالقيمة "./card.html" مع فاصلة.', 'Write templateUrl set to "./card.html" with a trailing comma.'], 'templateUrl: "./card.html",', "@Component({ selector: 'app-card',\n    {{edit}}\n})\nexport class Card {}"],
      ["style-file", ["ملف تنسيق للمكوّن", "Link a component stylesheet"], ['اكتب styleUrl بالقيمة "./card.css" مع فاصلة.', 'Write styleUrl set to "./card.css" with a trailing comma.'], 'styleUrl: "./card.css",', "@Component({ selector: 'app-card', template: '<p>Card</p>',\n    {{edit}}\n})\nexport class Card {}"],
      ["standalone-import", ["ضم مكوّن جاهز للقالب", "Import a standalone child component"], ["اكتب خاصية imports فيها BadgeComponent مع فاصلة.", "Write the imports entry containing BadgeComponent with a trailing comma."], "imports: [BadgeComponent],", "@Component({ selector: 'app-card', template: '<app-badge />',\n    {{edit}}\n})\nexport class Card {}"],
      ["component-field", ["قيمة من الكلاس للقالب", "Add a class field for the template"], ['عرّف حقل title من نوع string وقيمته "Agenda".', 'Declare the string field title with value "Agenda".'], 'title: string = "Agenda";', "export class Schedule {\n    {{edit}}\n}"],
      ["onpush-strategy", ["تتبّع تغييرات المكوّن عند الحاجة", "Set the OnPush change detection strategy"], ["اكتب changeDetection بقيمة ChangeDetectionStrategy.OnPush مع فاصلة.", "Set changeDetection to ChangeDetectionStrategy.OnPush with a trailing comma."], "changeDetection: ChangeDetectionStrategy.OnPush,", "@Component({ selector: 'app-card', template: '<p>Card</p>',\n    {{edit}}\n})\nexport class Card {}"]
    ]
  },
  {
    topic: "angular-bindings", level: "intermediate",
    concept: ["ربط حالة المكوّن بالقالب أو توصيل حدث منه", "Send component state to a template or route an event back"],
    detail: ["الأقواس المربّعة لقيمة خارجة من الكلاس، والعادية لحدث جاي من القالب.", "Square brackets bind values into the template; parentheses listen to events."],
    drills: [
      ["render-title", ["عرض عنوان من الكلاس", "Render a title from component state"], ["اكتب p وفيها interpolation للحقل title.", "Write a p that interpolates the title field."], "<p>{{ title }}</p>"],
      ["disabled-binding", ["تحكم في تعطيل زر", "Bind a button’s disabled state"], ['اكتب زر نصه "Save" واربط disabled بالحقل busy.', 'Write a "Save" button with disabled bound to busy.'], '<button [disabled]="busy">Save</button>'],
      ["click-binding", ["استدعِ الحفظ من الزر", "Call save from a button"], ['اكتب زر "Save" ينادي save() في حدث click.', 'Write a "Save" button calling save() on click.'], '<button (click)="save()">Save</button>'],
      ["selected-class", ["كلاس مشروط بالقيمة", "Toggle a class with a condition"], ['اكتب p بالنص "Seat" واربط class.selected بـ chosen.', 'Write a p labeled "Seat" with class.selected bound to chosen.'], '<p [class.selected]="chosen">Seat</p>'],
      ["percent-width", ["عرض شريط بالنسبة المئوية", "Bind a progress bar’s percentage width"], ["اكتب div فاضي واربط style.width.% بـ progress.", "Write an empty div with style.width.% bound to progress."], '<div [style.width.%]="progress"></div>'],
      ["accessible-label", ["اسم زر ديناميكي لقارئ الشاشة", "Bind an accessible button label"], ['اكتب زر نصّه "Go" و[attr.aria-label] بقيمة actionLabel.', 'Write a button "Go" with attr.aria-label bound to actionLabel.'], '<button [attr.aria-label]="actionLabel">Go</button>'],
      ["template-reference", ["خد النص من عنصر القالب", "Read an input through a template reference"], ['اكتب input مرجعه #name، ثم زر "Add" ينادي add(name.value) عند click.', 'Write an input with reference #name, then an "Add" button calling add(name.value) on click.'], '<input #name><button (click)="add(name.value)">Add</button>']
    ]
  },
  {
    topic: "angular-control", level: "intermediate",
    concept: ["التحكّم في عرض العناصر حسب الحالة", "Control what is rendered using state"],
    detail: ["اكتب شرط العرض أو مفتاح التتبّع، وبعدها حط الوسم المطلوب جوّه البلوك.", "Choose the condition or tracking key, then put the requested markup inside the block."],
    drills: [
      ["if-available", ["اظهر نص لما المكان متاح", "Show a message when availability is true"], ['استخدم @if على available لعرض p بالنص "Open".', 'Use @if on available to show a p with "Open".'], "@if (available) { <p>Open</p> }"],
      ["else-unavailable", ["رسالة بديلة عند عدم الإتاحة", "Add an unavailable message"], ['ضيف @else تعرض p بالنص "Closed".', 'Add an @else showing a p with "Closed".'], "@else { <p>Closed</p> }", "@if (available) { <p>Open</p> }\n{{edit}}"],
      ["for-track-id", ["قائمة تتبّع كل عنصر بالمعرّف", "Render a list keyed by item ID"], ["اكتب @for بـ item of items، تتبّع item.id واعرض item.name في p.", "Use @for with item of items, track item.id and show item.name in a p."], "@for (item of items; track item.id) { <p>{{ item.name }}</p> }"],
      ["empty-message", ["رسالة للقائمة الفاضية", "Add an empty-list message"], ['اكتب @empty تعرض p بالنص "No items".', 'Add @empty with a p containing "No items".'], "@empty { <p>No items</p> }", "@for (item of items; track item.id) { <p>{{ item.name }}</p> }\n{{edit}}"],
      ["switch-status", ["عرض حالة بالحالات المتعددة", "Select markup by status"], ['اكتب @switch على status فيها @case للقيمة "paid" تعرض <p>Paid</p>.', 'Write @switch on status with a @case for "paid", displaying <p>Paid</p>.'], '@switch (status) { @case ("paid") { <p>Paid</p> } }'],
      ["deferred-card", ["أجّل تحميل التفاصيل لما تظهر", "Defer details until they enter the viewport"], ["اكتب @defer بتشغيل on viewport وبداخلها <app-details />.", "Write an @defer block using on viewport that renders <app-details />."], "@defer (on viewport) { <app-details /> }", "{{edit}}\n@placeholder { <p>Details</p> }"],
      ["deferred-placeholder", ["محتوى مؤقّت قبل التفاصيل", "Show a placeholder before deferred content"], ['ضيف @placeholder تعرض p بالنص "Details coming".', 'Add a @placeholder showing a p with "Details coming".'], "@placeholder { <p>Details coming</p> }", "@defer { <app-details /> }\n{{edit}}"]
    ]
  },
  {
    topic: "angular-signals", level: "intermediate",
    concept: ["حالة قابلة للتغيّر وقيمة مشتقّة منها", "Reactive state and values derived from it"],
    detail: ["اقرأ قيمة Signal باستدعائها. غيّرها بـ set أو update حسب المطلوب.", "Read a signal by calling it. Change it with set or update as appropriate."],
    drills: [
      ["initial-count", ["ابدأ عدّاد Signal", "Initialize a signal counter"], ["عرّف حقل count بـ signal يبدأ من صفر.", "Declare the count field with signal starting at zero."], "count = signal(0);", "class Counter {\n    {{edit}}\n}"],
      ["render-signal", ["اقرأ Signal في القالب", "Read a signal in a template"], ["اعرض count داخل p. اقرأ القيمة باستدعاء count.", "Use a p to render the value from calling count."], "<p>{{ count() }}</p>"],
      ["reset-count", ["صفّر عدّاد Signal", "Reset a signal counter"], ["جوّه reset، استخدم set على this.count بقيمة صفر.", "Inside reset, call set on this.count with zero."], "this.count.set(0);", "reset() {\n    {{edit}}\n}"],
      ["increment-count", ["زوّد عدّاد من قيمته الحالية", "Increment from the previous signal value"], ["استخدم this.count.update مع value => value + 1.", "Call this.count.update with value => value + 1."], "this.count.update(value => value + 1);"],
      ["computed-total", ["إجمالي يتحدّث مع عدد التذاكر", "Derive a total from the ticket count"], ["عرّف total بقيمة computed بتضرب this.count() في this.price().", "Define total as computed with this.count() times this.price()."], "total = computed(() => this.count() * this.price());"],
      ["readonly-signal", ["اعرض الإشارة للقراءة", "Expose a read-only signal"], ["عرّف count للقراءة عن طريق this.internalCount.asReadonly().", "Define count from this.internalCount.asReadonly()."], "count = this.internalCount.asReadonly();"],
      ["signal-side-effect", ["راقب قيمة عند تغيّرها", "Observe a signal with an effect"], ["اكتب effect بدالة سهمية تطبع this.count() في console. استخدم جسم بين أقواس معقوفة.", "Write an effect with a block-bodied arrow function that logs this.count()."], "effect(() => { console.log(this.count()); });", "constructor() {\n    {{edit}}\n}"]
    ]
  },
  {
    topic: "angular-communication", level: "intermediate",
    concept: ["تواصل واضح بين المكوّن الأب والابن", "Explicit parent-child communication"],
    detail: ["input ينقل قيمة من الأب، وoutput يبلّغ الأب بحدث من الابن.", "input passes a value into the child; output sends an event back to the parent."],
    drills: [
      ["default-input", ["عنوان له قيمة افتراضية", "Declare a component input with a default"], ['عرّف title باستخدام input<string> بالقيمة "Guest".', 'Declare title using input<string> with default "Guest".'], 'title = input<string>("Guest");'],
      ["required-input", ["معرّف لازم الأب يمرّره", "Require an input ID"], ["عرّف id بـ input.required<number>().", "Declare id with input.required<number>()."], "id = input.required<number>();"],
      ["pass-input", ["ابعث اسم للبطاقة", "Pass a name to a child card"], ["اكتب app-card واربط title بحقل name. استخدم وسم ذاتي القفل.", "Write a self-closing app-card and bind title to name."], '<app-card [title]="name" />'],
      ["output-event", ["عرّف حدث اختيار", "Declare a selection event"], ["عرّف selected باستخدام output<number>().", "Declare selected using output<number>()."], "selected = output<number>();"],
      ["emit-event", ["ابعث المعرّف بعد الاختيار", "Emit the chosen ID"], ["نادِ this.selected.emit مع id.", "Call this.selected.emit with id."], "this.selected.emit(id);", "choose(id: number) {\n    {{edit}}\n}"],
      ["listen-output", ["استقبل اختيار البطاقة", "Listen for a child selection"], ["اكتب app-card ذاتي القفل، وعند selected نادِ save($event).", "Write a self-closing app-card whose selected event calls save($event)."], '<app-card (selected)="save($event)" />'],
      ["editable-model", ["قيمة مشتركة قابلة للتعديل", "Create an editable model input"], ["عرّف quantity بـ model<number> يبدأ من 1.", "Declare quantity with model<number> starting at 1."], "quantity = model<number>(1);"]
    ]
  },
  {
    topic: "angular-services", level: "advanced",
    concept: ["خدمة تدير منطقًا أو مصدر بيانات خارج القالب", "A service responsible for logic or a data source"],
    detail: ["حدّد الخدمة المطلوبة في inject، واذكر نوع البيانات عند طلب النتيجة.", "Name the service passed to inject and type the data returned by a request."],
    drills: [
      ["root-service", ["سجّل خدمة من الجذر", "Provide a service at the root"], ['اكتب decorator Injectable بإعداد providedIn: "root".', 'Write the Injectable decorator with providedIn: "root".'], '@Injectable({ providedIn: "root" })', "{{edit}}\nexport class CatalogueService {}"],
      ["inject-catalogue", ["استخدم خدمة داخل مكوّن", "Inject a service into a component"], ["عرّف حقل private readonly catalogue باستخدام inject(CatalogueService).", "Declare private readonly catalogue using inject(CatalogueService)."], "private readonly catalogue = inject(CatalogueService);", "class ListComponent {\n    {{edit}}\n}"],
      ["client-provider", ["جهّز HttpClient للتطبيق", "Provide HttpClient to the app"], ["اكتب providers فيها provideHttpClient() مع فاصلة.", "Write providers containing provideHttpClient() with a trailing comma."], "providers: [provideHttpClient()],", "export const appConfig: ApplicationConfig = {\n    {{edit}}\n};"],
      ["typed-request", ["طلب يرجّع قائمة محدّدة النوع", "Make a typed list request"], ['ارجع طلب GET بمعامل النوع Movie[] من this.http للمسار "/api/movies".', 'Return a GET from this.http typed Movie[] to "/api/movies".'], 'return this.http.get<Movie[]>("/api/movies");', "load() {\n    {{edit}}\n}"],
      ["query-param", ["ابعت كلمة بحث كوسيط", "Pass a search query parameter"], ['ارجع GET لـ "/api/movies" بنوع Movie[] وبـ params فيها q يساوي search.', 'Return a GET to "/api/movies" typed Movie[] with params q set to search.'], 'return this.http.get<Movie[]>("/api/movies", { params: { q: search } });', "search(search: string) {\n    {{edit}}\n}"],
      ["to-signal", ["حوّل بيانات الطلب إلى Signal", "Convert an Observable to a signal"], ["عرّف movies من movies$ باستخدام toSignal وقيمة أولية [].", "Define movies from movies$ using toSignal with an initial empty array."], "movies = toSignal(movies$, { initialValue: [] });"],
      ["http-fallback", ["ارجع قائمة فاضية عند فشل الطلب", "Provide an empty list on request failure"], ["ارجع request$.pipe مع catchError بدالة سهمية ترجع of([]).", "Return request$.pipe with catchError and an arrow function returning of([])."], "return request$.pipe(catchError(() => of([])));", "load() {\n    {{edit}}\n}"]
    ]
  },
  {
    topic: "angular-routing", level: "advanced",
    concept: ["اختيار الصفحة عن طريق عنوان المسار", "Choose a view from a route address"],
    detail: ["اكتب path من غير شرطة في تعريف المسار. استخدم شرطة أولى للرابط المطلق.", "Omit the slash in a route definition’s path. Use a leading slash for absolute links."],
    drills: [
      ["route-list", ["عرّف مسار الصفحة", "Define a page route"], ['اكتب كائن يربط path بقيمة "movies" وcomponent يساوي MoviesPage.', 'Write a route object with path "movies" and component MoviesPage.'], '{ path: "movies", component: MoviesPage }', "const routes: Routes = [{{edit}}];"],
      ["router-provider", ["ركّب الراوتر في التطبيق", "Provide the app router"], ["اكتب providers فيها provideRouter(routes) مع فاصلة.", "Write providers containing provideRouter(routes) with a trailing comma."], "providers: [provideRouter(routes)],", "const appConfig: ApplicationConfig = { {{edit}} };"],
      ["router-link", ["لينك بين صفحتين", "Navigate between app pages"], ['اكتب رابط نصّه "Movies" بـ routerLink قيمته "/movies".', 'Write an anchor "Movies" with routerLink="/movies".'], '<a routerLink="/movies">Movies</a>'],
      ["router-outlet", ["مكان عرض الصفحة الحالية", "Render the active route"], ["اكتب router-outlet بوسمي فتح وقفل بدون محتوى.", "Write an empty router-outlet with opening and closing tags."], "<router-outlet></router-outlet>"],
      ["route-parameter", ["مسار تفاصيل بمعرّف متغيّر", "Route to details by ID"], ['اكتب كائن لمسار "movies/:id" والمكوّن MoviePage.', 'Write a route object for "movies/:id" and MoviePage.'], '{ path: "movies/:id", component: MoviePage }', "const routes: Routes = [{{edit}}];"],
      ["read-route-id", ["خد المعرّف من المسار", "Read an ID from the route"], ['عرّف const id بقراءة "id" من this.route.snapshot.paramMap باستخدام get.', 'Declare const id by getting "id" from this.route.snapshot.paramMap.'], 'const id = this.route.snapshot.paramMap.get("id");'],
      ["full-redirect", ["حوّل المسار الفاضي إلى قائمة الأفلام", "Redirect the empty path to movies"], ['اكتب كائن path فاضي وredirectTo بقيمة "movies" وpathMatch بقيمة "full".', 'Write a route object with empty path, redirectTo "movies", and pathMatch "full".'], '{ path: "", redirectTo: "movies", pathMatch: "full" }', "const routes: Routes = [{{edit}}];"]
    ]
  },
  {
    topic: "angular-forms", level: "advanced",
    concept: ["قراءة بيانات نموذج والتحقّق منها", "Read and validate form data"],
    detail: ["اربط الحقل بكائن التحكم في القالب، واختبر قيمة صحيحة وأخرى ناقصة.", "Bind the field to its form control, then reason through valid and missing values."],
    drills: [
      ["name-form-control", ["تحكّم في حقل الاسم", "Create a name form control"], ["عرّف name باستخدام new FormControl بقيمة نص فاضي.", "Define name with new FormControl and an empty string."], 'name = new FormControl("");'],
      ["non-null-input", ["خلّي قيمة الحقل نص دائمًا", "Keep a field non-nullable"], ["عرّف name بـ new FormControl بقيمة فاضية وnonNullable: true.", "Define name with new FormControl, an empty string and nonNullable: true."], 'name = new FormControl("", { nonNullable: true });'],
      ["required-form-control", ["الاسم لازم يتكتب", "Require a name in a form control"], ["عرّف name بـ FormControl نص فاضي وValidators.required.", "Define name as a new FormControl with an empty string and Validators.required."], 'name = new FormControl("", Validators.required);'],
      ["bind-form-control", ["اربط الحقل بالقالب", "Bind a form control to its input"], ["اكتب input واربط formControl بالحقل name.", "Write an input bound to name via formControl."], '<input [formControl]="name">'],
      ["form-group", ["اجمع حقول النموذج", "Group related form controls"], ["عرّف form بـ new FormGroup وبداخله خاصية name تساوي this.name.", "Define form as new FormGroup with the name control set to this.name."], "form = new FormGroup({ name: this.name });"],
      ["group-submit", ["استقبل حدث إرسال النموذج", "Handle a form submission"], ['اكتب form فاضي، اربط formGroup بـ form وفي ngSubmit نادِ save().', 'Write an empty form with formGroup bound to form and ngSubmit calling save().'], '<form [formGroup]="form" (ngSubmit)="save()"></form>'],
      ["disable-invalid", ["امنع الإرسال طول ما النموذج فيه خطأ", "Disable submit for an invalid form"], ['اكتب زر بنوع submit ونص "Save". اربط disabled بـ form.invalid.', 'Write a submit button "Save" with disabled bound to form.invalid.'], '<button type="submit" [disabled]="form.invalid">Save</button>']
    ]
  }
];

function angularLab(group, [id, title, goal, canonical, template]) {
  return shortPractice({
    id: "ng-" + id,
    topic: group.topic,
    level: group.level,
    title,
    goal,
    sketch: [["مكان التعديل", "Edit location"], group.concept, ["فحص مقطع الكود", "Snippet check"]],
    plan: [
      ["إيه دور الجزء ده؟", "What is this part responsible for?"],
      group.concept, ["تنسيق مظهر الصفحة بـ CSS", "Styling the page with CSS"]
    ],
    step: {
      kind: "angular", template, canonical,
      hint: ["اشتغل على جزء الكود المحدد من المثال. أسماء الحقول والقيم موجودة في السؤال.", "Edit the requested snippet. Use the names and values in the task."],
      detailHint: group.detail
    },
    review: [
      ["إيه الاستخدام المناسب للمقطع ده؟", "What does this snippet contribute?"],
      group.concept, ["تغيير شكل الخطوط", "Change the font styling"]
    ]
  });
}

export const angularLabs = groups.flatMap(group => group.drills.map(drill => angularLab(group, drill)));
