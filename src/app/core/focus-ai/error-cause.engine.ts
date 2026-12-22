/**
 * Model 7A: Dedicated Local Error Root-Cause AI (0 MB, Deterministic)
 * Detects Hardcoding, Backticks misuse, Accidental Nesting, Missing Arrow,
 * Boundary misreads (> vs >=), Async/Await syntax, CSS Flexbox omission, and HTML unclosed tags.
 */

import { ErrorDiagnosis, FocusLessonMeta } from './types';

export function diagnoseErrorRootCause(code: string, lesson: FocusLessonMeta): ErrorDiagnosis {
  const safeCode = code || '';

  // Rule 0: Bracket / brace balance
  const openP = (safeCode.match(/\(/g) || []).length;
  const closeP = (safeCode.match(/\)/g) || []).length;
  const openB = (safeCode.match(/\{/g) || []).length;
  const closeB = (safeCode.match(/\}/g) || []).length;
  if (openP !== closeP || openB !== closeB) {
    return {
      category: 'خطأ سنتكس (أقواس)',
      message: `عدم توازن الأقواس: لديك (${openP} فتح مقابل ${closeP} إغلاق) و {${openB} فتح مقابل ${closeB} إغلاق}.`,
      likelyCause:
        'السبب المحتمل: سرعة الكتابة أو تبديل لوحة المفاتيح بين العربي والإنجليزي. استخدم شريط «رموز سريعة» أعلى المحرر.',
    };
  }

  if (lesson.trackKey === 'js' || lesson.trackKey === 'angular') {
    // Rule A: Hardcoding a declared variable's literal value instead of injecting the variable
    const decls: Array<{ name: string; val: string }> = [];
    const declRx = /(?:const|let)\s+([a-zA-Z_]\w*)\s*=\s*["']([^"']{2,})["']/g;
    let dm: RegExpExecArray | null;
    while ((dm = declRx.exec(safeCode)) !== null) {
      decls.push({ name: dm[1], val: dm[2] });
    }
    for (const d of decls) {
      const usedVar = new RegExp(`\\b${d.name}\\b`, 'g');
      const matches = safeCode.match(usedVar) || [];
      const valOccurrences = safeCode.split(d.val).length - 1;
      if (matches.length <= 1 && valOccurrences >= 2) {
        return {
          category: 'تثبيت قيمة بدل متغير (Hardcoding)',
          message: `كتبتَ القيمة "${d.val}" كنص ثابت بدلاً من حقن المتغير ${d.name} (مثل \${${d.name}}).`,
          likelyCause:
            'السبب المحتمل: التركيز على شكل الناتج المطلوب في السؤال ونسيان ربطه بالمتغير المعرّف بالأعلى — لو تغيّر الاسم لاحقاً لن يتحدث الناتج!',
        };
      }
    }

    // Rule B: Using ${...} inside regular quotes "..." or '...' instead of backticks `...`
    if (
      /["'][^"']*\$\{[^}]+\}[^"']*["']/.test(safeCode) &&
      !/`[^`]*\$\{[^}]+\}[^`]*`/.test(safeCode)
    ) {
      return {
        category: 'خطأ علامات تنصيص (Backticks)',
        message: 'استخدمتَ ${...} داخل علامات تنصيص عادية (" أو \') بدلاً من علامة الباك تيك (`).',
        likelyCause:
          'السبب المحتمل: نسيان أن حقن المتغيرات ${} لا يعمل إلا داخل علامات الباك تيك (`) الموجودة في شريط الرموز السريعة.',
      };
    }

    // Rule C: Accidental Nesting (.map inside .filter)
    if (/\.filter\s*\([^)]*\.map\s*\(/i.test(safeCode)) {
      return {
        category: 'خطأ تداخل (Nesting)',
        message:
          'وضعتَ .map() داخل قوس .filter()! الصحيح إغلاق قوس .filter(...) أولاً ثم إلحاق .map(...) بعدها بالتسلسل.',
        likelyCause:
          'السبب المحتمل: فهمت المنطق الصحيح (فلتر ثم ماب) لكن اختلط عليك موضع إغلاق القوس.',
      };
    }

    // Rule D: Missing arrow =>
    if (/\.(filter|map|find|reduce)\s*\(\s*[a-zA-Z_]+\s+[^=>]/.test(safeCode)) {
      return {
        category: 'نسيان السهم =>',
        message: 'نسيتَ رمز الدالة السهمية => بعد اسم المتغير (مثال: s => s >= 50).',
        likelyCause:
          'السبب المحتمل: سهو بسيط في السنتكس؛ اضغط زر => في شريط الرموز السريعة.',
      };
    }

    // Rule E: Boundary / Operator misread (> instead of >=)
    if (
      /أو أكثر|>=|at least/i.test(lesson.task || '') &&
      />\s*(\d+)\b/.test(safeCode) &&
      !/>=\s*(\d+)\b/.test(safeCode)
    ) {
      return {
        category: 'تفصيلة شرطية (عدم انتباه)',
        message:
          'استخدمتَ علامة أكبر من (>) فقط بدل أكبر من أو يساوي (>=)، ما يستبعد القيمة الحدية نفسها!',
        likelyCause:
          'السبب المحتمل: قراءة سريعة لنص المطلوب دون الانتباه لكلمة «تساوي أو أكثر».',
      };
    }

    // Rule F: await without async
    if (/\bawait\b/.test(safeCode) && !/\basync\b/.test(safeCode)) {
      return {
        category: 'سنتكس Async/Await',
        message: 'استخدمتَ await بدون كتابة كلمة async قبل function.',
        likelyCause: 'السبب المحتمل: نسيان أن await لا تُسمح إلا داخل دالة async.',
      };
    }
  } else if (lesson.trackKey === 'css') {
    if (
      /(justify-content|align-items)\s*:/i.test(safeCode) &&
      !/display\s*:\s*(flex|grid)/i.test(safeCode)
    ) {
      return {
        category: 'خاصية ناقصة (CSS)',
        message: 'كتبتَ justify-content أو align-items بدون تفعيل display: flex على العنصر الأب.',
        likelyCause:
          'السبب المحتمل: التركيز على خاصية التوسيط ونسيان تفعيل نظام Flexbox أولاً.',
      };
    }
  } else if (lesson.trackKey === 'html') {
    const openTags = (safeCode.match(/<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g) || []).filter(
      (t) => !/\/>$/.test(t) && !/^<(img|input|br|hr|meta|link)\b/i.test(t)
    ).length;
    const closeTags = (safeCode.match(/<\/[a-zA-Z][a-zA-Z0-9]*>/g) || []).length;
    if (openTags > closeTags) {
      return {
        category: 'خطأ وسم (HTML)',
        message: `يوجد وسم HTML مفتوح بدون إغلاق (${openTags} فتح مقابل ${closeTags} إغلاق).`,
        likelyCause: 'السبب المحتمل: نسيان وسم الإغلاق </tag> في نهاية العنصر.',
      };
    }
  }

  return {
    category: 'تعارض مع المطلوب',
    message:
      'الكود لم يحقق كامل المطلوب بعد. راجع هيكل السنتكس: ' + (lesson.syntaxBlueprint || ''),
    likelyCause:
      'السبب المحتمل: قد يكون هناك تفصيلة في المطلوب لم تُطبّق بعد، أو اسم متغير/قيمة مختلفة عمّا طُلب.',
  };
}
