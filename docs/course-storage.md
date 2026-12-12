# تخزين دروس Learn Step

## التشغيل المجاني

شغّل `npm run build` في جذر المشروع. ينشئ البناء قاعدة SQLite في `build/courses.sqlite` ويعيد فتحها، ويتحقق من تطابق كل درس وخطواته وترتيبه ومعرّفه مع المحتوى الأصلي. ملفات `*-lessons.json` في جذر المشروع هي مدخلات التحرير. حدّث النسخة المقابلة في `public/` معها. يوقف البناء النشر عند وجود اختلاف.

جدول `course_tracks` يخزّن بيانات المسار وبصمة المحتوى. جدول `course_lessons` يخزّن الدرس بمعرّفه وترتيبه داخل المسار. يقرأ المتصفح ملفات JSON المضغوطة بنيويًا من `dist/` على الروابط المعتادة. قاعدة البناء مؤقتة وتتجدد من المصدر. تبقى ملفات التقدم ومزامنة المتعلمين منفصلة.

## نسخة سحابية اختيارية على Cloudflare D1

هذه نسخة مستقلة للمحتوى العام. لا يحتاج تشغيل الموقع إلى ربطها. من جذر المشروع، مع حساب Cloudflare المجاني، شغّل الأوامر بالترتيب. استخدم اسم قاعدة جديدًا إذا سبق لك الاستيراد.

```sh
npm run courses:export
npx wrangler login
npx wrangler d1 create learnstep-courses-v1
npx wrangler d1 execute learnstep-courses-v1 --remote --file=build/courses.sql
npx wrangler d1 execute learnstep-courses-v1 --remote --command="SELECT track, COUNT(*) FROM course_lessons GROUP BY track"
```

تحقق من الأعداد عند هذا الإصدار.

| المسار | الدروس |
|---|---:|
| HTML | 54 |
| CSS | 94 |
| JavaScript | 119 |
| قواعد البيانات | 124 |
| Angular | 106 |
| C# | 117 |

ملف الاستيراد يضيف الصفوف إلى قاعدة فارغة. إذا توقف الاستيراد، افحص الأعداد قبل المحاولة التالية واستخدم قاعدة فارغة لتفادي تكرار المعرّفات. للتراجع عن تحديث الموقع أعد نشر البناء من فرع `backup/before-studio-9673360`. لا يحتاج الرجوع إلى تعديل بيانات المتعلمين.

[حدود D1 المجانية](https://developers.cloudflare.com/d1/platform/pricing/) · [الاستيراد والتصدير](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
