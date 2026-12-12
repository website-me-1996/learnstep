# StepLearn — منصة تعلّم البرمجة بالتجربة

> **Interactive Micro-Learning Platform & Browser Workbench**
> **تنفيذ وتصميم:** المهندس أحمد عاشور (Eng. Ahmed Ashour)

[![Netlify Status](https://api.netlify.com/api/v1/badges/deploy-status)](https://app.netlify.com)
[![CodeMirror](https://img.shields.io/badge/CodeMirror-6-blue.svg)]()
[![License](https://img.shields.io/badge/License-Proprietary-red.svg)]()

> **Migration status:** The production-capable application in this repository is currently Vite/JavaScript. Angular 22 is a course track and editor feature, not yet the application shell. See [the migration progress](docs/MIGRATION_PROGRESS.md) before making architecture or deployment assumptions.

---

## 🌟 نظرة عامة | Overview

### بالعربية (Arabic)
**StepLearn (خطوة للتعلم)** هي منصة ويب تعليمية ترتكز على مبدأ **الممارسة العملية خطوة بخطوة (Learning by Doing)** والتعليم الدقيق (Micro-Learning). يعمل التطبيق الحالي باستخدام Vite وJavaScript، ويوفر مسارات تعليمية ومحررات ومحاكاة داخل المتصفح، بما فيها منهج Angular 22.

### In English
**StepLearn** is an interactive micro-learning platform for guided, hands-on programming practice. The current application uses Vite and JavaScript and includes browser-based editors and simulators alongside a 60-lesson Angular curriculum. The application shell itself has not yet migrated to Angular.

---

## مسار أساسيات C#

افتح بطاقة C# من قائمة المسارات أو انتقل إلى `/#csharp`. يضم المسار **117 درسًا و936 خطوة** موزعة على 16 وحدة، من أول برنامج إلى هياكل البيانات والبحث والترتيب والأشجار والرسوم البيانية.

يبدأ كل درس بمشهد قبل عرض الكود. يتبعه تنفيذ خطوة بخطوة وتمارين بتلميحات، مع حفظ التقدّم والمسودات لكل متعلم في المتصفح.

المحاكي التعليمي المدمج يتولى التتبّع والتقييم. تشغيل .NET عبر WebAssembly متاح بصفة تجريبية، واختبار إقلاعه وإيقافه داخل المتصفح ما زال معلقًا. [تفاصيل المشغّل](runtime/csharp/README.md)

أعد توليد ملفات الدروس باستخدام `npm run curriculum:csharp`، وتحقق منها باستخدام `npm run test:csharp`. تختتم الوحدة الأخيرة بمشروع يحسب أقصر مسار بين محطتين ويختبر الحالات الحدية. [خطة المسار](docs/csharp/PLAN.md) · [سجل التقدّم والاختبارات](docs/csharp/PROGRESS.md)

---

## 🚀 المميزات الرئيسية | Core Features

### 1. مسار Angular 22 الاحترافي الشامل (60 درساً)
- **المرحلة 1: أساسيات TypeScript الحديثة (Modern TypeScript Foundations)** — الكتابة الساكنة الصارمة، الكائنات، الواجهات (Interfaces)، والـ Generics.
- **المرحلة 2: معمارية المكونات المستقلة (Standalone Components Architecture)** — هيكل المكونات المستقلة، التحكم في المدخلات والمخرجات (`input()`, `output()`).
- **المرحلة 3: بنيات التحكم الجديدة وتدفق التحكم (Control Flow & Deferrable Views)** — `@if`, `@for`, `@switch` وكتل `@defer` للتحميل الكسول فائق السرعة.
- **المرحلة 4: نظام الإشارات التفاعلي (Reactivity with Angular Signals)** — `signal()`, `computed()`, `effect()`, ومزامنة الحالة التفاعلية بدون Zone.js.
- **المرحلة 5: حقن الاعتماديات وطلبات الشبكة (Modern DI & HttpClient)** — `inject()`, `HttpClient`, والاعتراضات الوظيفية (Functional Interceptors).
- **المرحلة 6: التوجيه ونماذج الإشارات (Routing & Signal Forms)** — المسارات المستقلة، حراس التوجيه الوظيفية (Functional Guards)، وربط النماذج الحديثة.
- **المرحلة 7: مشروع التخرج المؤسسي (Khotwa Cinema Pro Capstone)** — تطبيق سينما ومقاعد متكامل يدمج كافة المفاهيم المتقدمة بمستويات جودة إنتاجية.

### 2. بيئة تطوير ومحاكاة مدمجة داخل المتصفح
- **محرر CodeMirror 6 فائق السرعة**: إكمال تلقائي، تلوين تركيبي، وتجربة كتابة أكواد غامرة ومريحة.
- **محاكاة تفاعلية فورية**: استعراض فوري للمخرجات في بطاقة محاكاة تفاعلية (Sandbox Preview).
- **تكامل WebContainers**: دعم تشغيل معمارية خادم الويب وحاويات Node داخل المتصفح مع عزل أمني صارم (`COEP/COOP`).
- **تصدير المشاريع**: إمكانية استخراج وتحميل مشاريع حقيقية بصيغة ZIP جاهزة للتشغيل محلياً عبر Angular CLI.

### 3. منهجية الخطوات الخمس الدقيقة (5-Step Pedagogical Model)
1. **الفكرة الأساسية (The Concept)**: شرح مركز ومباشر للمفهوم بدون حشو نظري.
2. **ابنِ الكود (Build Step)**: بناء الكود التفاعلي بلبنات محكمة.
3. **جرّب بنفسك (Hands-on Experimentation)**: بيئة مفتوحة للممارسة مع تصحيح ذكي ومرن للمسافات البيضاء.
4. **سؤال التأكيد (Check Question)**: اختبار تفاعلي سريع لقياس الاستيعاب الحقيقي.
5. **إضافة للبنة المشروع (Project Integration)**: ربط المهارة المكتسبة بالمشروع التطبيقي النهائي.

### 4. حماية الملكية الفكرية ومكافحة التجريف (Security & IP Protection)
- **علامة مائية ديناميكية موثقة**: تشمل اسم المتعلم، المعرف الرقمي، والبصمة الزمنية لمنع تصوير الشاشة غير المصرح به.
- **اعتراض محاولات النسخ والتقاط الشاشة**: تعطيل اختصارات أدوات التطوير (DevTools)، وأمر الطباعة، واعتراض زر `PrintScreen`.
- **مكافحة زواحف الذكاء الاصطناعي**: ملف `robots.txt` وترويسات `X-Robots-Tag: noai, noimageai, noarchive` لحظر استخراج المحتوى عبر روبوتات النماذج التوليدية (GPTBot, ClaudeBot, PerplexityBot, إلخ).

---

## 🛠️ التقنيات المستخدمة | Tech Stack

- **Current Core Runtime**: Modern JavaScript (ES Modules & Classic Scripts)
- **Bundler & Dev Server**: [Vite](https://vitejs.dev/) v7
- **Code Editor**: [CodeMirror 6](https://codemirror.net/)
- **In-Browser Runtime**: [@webcontainer/api](https://webcontainers.io/)
- **Archive Generation**: [JSZip](https://stuk.github.io/jszip/)
- **Testing Engine**: Node.js Built-in Test Runner (`node --test`)
- **Migration Preview**: Angular 22 standalone app under `src/`, built separately from Vite
- **Deployment Configuration**: Netlify settings are present in the repository; the active production host has not been independently verified.

---

## 💻 التشغيل والتطوير المحلي | Local Development & Setup

### المتطلبات الأساسية (Prerequisites)
- [Node.js](https://nodejs.org/) الإصدار 20 أو أحدث لتطبيق Vite الحالي. أوامر معاينة Angular تتطلب Node `^22.22.3 || ^24.15.0 || >=26.0.0`؛ إعداد Node 20 في النشر لم يتغير.
- [npm](https://www.npmjs.com/) الإصدار 10 أو أحدث.

### خطوات التثبيت والتشغيل
```bash
# 1. استنساخ المستودع (Clone the repository)
git clone https://github.com/website-me-1996/learnstep.git
cd learnstep

# 2. تثبيت الاعتماديات المقفلة (Install locked dependencies)
npm ci

# 3. تشغيل خادم التطوير المحلي (Start development server)
npm run dev

# 4. بناء نسخة الإنتاج المجهزة (Build for production)
npm run build

# 5. تشغيل حزمة الاختبارات الشاملة (Run automated tests)
npm test
```

### معاينة Angular المعزولة

تعمل هذه المعاينة على مسارات تعلم قراءة فقط، وتحمّل بيانات المناهج والترجمات الإنجليزية الحقيقية. صفحة التقدم تعرض ملخصًا للعدادات والنجوم والمحاولات الأسبوعية المحفوظة فعلًا لكل متعلم، دون تعديل سجلاته. صفحة الإعدادات تحفظ تفضيلات المظهر واللغة في المفتاح المحلي الحالي `learnstep-preferences-v1`؛ لا تحفظ المعاينة تقدم الدروس أو مسوداتها. لا تستبدل تطبيق Vite.

```bash
npm run dev:angular
npm run typecheck:angular
npm run test:angular
npm run build:angular
```

يخرج بناء Angular إلى `build/angular-app`، بينما يبقى بناء Vite المعتاد في `dist`. لا تنشر معاينة Angular ولا تغيّر إعدادات الاستضافة أو أمر البناء الإنتاجي أثناء الهجرة.

---

## 🧪 حزمة الاختبارات وضمان الجودة | Automated Testing & QA

يستخدم المشروع مشغّل اختبارات Node.js للتحقق من المناهج والسلوك ومكونات المنصة. نجاح البناء لا يعني اجتياز جميع الاختبارات أو اكتمال نقل التطبيق إلى Angular. يحتوي خط الأساس المسجل في [تقرير التقدم](docs/MIGRATION_PROGRESS.md) على إخفاقات اختبارات معروفة تحتاج إلى تصنيف.

لتشغيل الاختبارات:
```bash
npm test
```
يتحقق الأمر من ملفات المناهج ويشغّل الاختبارات الموجودة، بما فيها اختبارات مسارات التعلّم والوكلاء. راجع نتيجة التنفيذ الفعلية عند كل تغيير. توجد تفاصيل Open Agentic Web في [الدليل](docs/open-agentic-web.md).

---

## 🌐 إعدادات النشر الموجودة في المستودع | Repository Deployment Configuration

يحتوي المستودع على إعدادات Netlify التالية، لكن وجودها لا يثبت أن Netlify هو مضيف الإنتاج الحالي:

- **Build Command**: `npm run build`
- **Publish Directory**: `dist`
- **SPA Fallback Redirect**:
  ```toml
  [[redirects]]
    from = "/*"
    to = "/index.html"
    status = 200
  ```
- **Cross-Origin Isolation Headers (Mandatory for WebContainers)**:
  - `Cross-Origin-Embedder-Policy: credentialless`
  - `Cross-Origin-Opener-Policy: same-origin`
- **Security & Anti-Scraping Headers**:
  - `X-Robots-Tag: noai, noimageai, noarchive`
  - `X-Frame-Options: SAMEORIGIN`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`

لا تشغّل `npm run deploy` ولا تغيّر إعدادات الإنتاج أثناء الهجرة. يجب أولًا تحديد المضيف الحي، وإعداد Preview معزول، واجتياز الاختبارات والحصول على موافقة المالك. راجع [الخطة](docs/MIGRATION_PLAN.md) و[تعليمات الرجوع](docs/ROLLBACK.md).

---

## 👤 التصميم وحقوق الملكية | Author & Copyright

**تنفيذ وتصميم وإشراف:**  
**المهندس أحمد عصام الدين عاشور (Eng. Ahmed Essam Ashour)**  
- GitHub: [@website-me-1996](https://github.com/website-me-1996)  
- Email: `website-me-1996@users.noreply.github.com`

> **تنبيه قانوني وحقوق النشر**:  
> جميع الحقوق الفكرية والتصميمات والمحتوى التعليمي والهندسي لمنصة **StepLearn** محفوظة بالكامل للمهندس **أحمد عاشور**. يمنع منعاً باتاً استنساخ أو إعادة توزيع أو استخدام المحتوى لأغراض تجارية دون موافقة خطية صريحة ومسبقة.
