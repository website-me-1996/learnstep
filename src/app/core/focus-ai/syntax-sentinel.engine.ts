/**
 * Model 7B: Smart Anti-Noise Syntax Struggle Sentinel + Ghost-Text + 3x Muscle-Memory Micro-Drill
 * Anti-Noise Rules:
 *   1. Ignore non-syntax errors.
 *   2. Enforce 90s cooldown so it never nags.
 *   3. Require >= 8 keystrokes (real typing effort) so accidental Run clicks are ignored.
 *   4. Ignore a single accidental typo; trigger ONLY on >= 2 same-category errors OR
 *      1 syntax error paired with >= 40% Backspace hesitation.
 */

import {
  FocusLessonMeta,
  MicroDrillRound,
  SyntaxSentinelEvent,
  SyntaxSentinelResult,
  SyntaxSentinelState,
} from './types';

export const TRACKED_SYNTAX_CATEGORIES: readonly string[] = [
  'خطأ سنتكس (أقواس)',
  'خطأ علامات تنصيص (Backticks)',
  'خطأ تداخل (Nesting)',
  'نسيان السهم =>',
  'سنتكس Async/Await',
  'تثبيت قيمة بدل متغير (Hardcoding)',
  'خاصية ناقصة (CSS)',
  'خطأ وسم (HTML)',
];

export const SENTINEL_COOLDOWN_MS = 90_000;
export const SENTINEL_MIN_KEYSTROKES = 8;
export const SENTINEL_BACKSPACE_HESITATION_PCT = 40;

export function createSyntaxSentinel(): SyntaxSentinelState {
  return {
    categoryCounts: {},
    lastTriggerMs: -SENTINEL_COOLDOWN_MS - 10_000,
    ignoredSingleTypos: 0,
  };
}

export function evaluateSyntaxSentinel(
  sentinel: SyntaxSentinelState,
  evt: SyntaxSentinelEvent
): SyntaxSentinelResult {
  if (!TRACKED_SYNTAX_CATEGORIES.includes(evt.category)) {
    return { trigger: false, reason: 'non_syntax' };
  }

  // Anti-Noise Rule 1: 90s Cooldown
  if (evt.nowMs - sentinel.lastTriggerMs < SENTINEL_COOLDOWN_MS) {
    return { trigger: false, reason: 'cooldown' };
  }

  // Anti-Noise Rule 2: Minimum real typing effort (>= 8 keystrokes)
  if ((evt.keystrokes || 0) < SENTINEL_MIN_KEYSTROKES) {
    sentinel.ignoredSingleTypos += 1;
    return { trigger: false, reason: 'low_effort_guard' };
  }

  sentinel.categoryCounts[evt.category] = (sentinel.categoryCounts[evt.category] || 0) + 1;
  const count = sentinel.categoryCounts[evt.category];

  // Anti-Noise Rule 3: Repeated pattern (>= 2) OR heavy Backspace hesitation (>= 40%)
  if (count >= 2 || (count === 1 && (evt.backspaceRatio || 0) >= SENTINEL_BACKSPACE_HESITATION_PCT)) {
    sentinel.lastTriggerMs = evt.nowMs;
    const why =
      count >= 2
        ? `تكرّر نفس نمط الخطأ («${evt.category}») ${count} مرات — ليس مجرد سهو عابر!`
        : `رصد المراقب خطأ «${evt.category}» مصحوباً بنسبة مسح وتردد مرتفعة (${evt.backspaceRatio}%).`;
    return {
      trigger: true,
      category: evt.category,
      message: `${why} يمكنك الآن استخدام «الكود الشبح» للكتابة فوق الظل أو «تدريب 3×» لتثبيت الصياغة بيدك فوراً.`,
    };
  }

  sentinel.ignoredSingleTypos += 1;
  return { trigger: false, reason: 'single_typo_ignored' };
}

/**
 * Ghost-Text Shadow Typing character-by-character match evaluator.
 * Normalizes line endings and returns exact match percentage + first mismatch index.
 */
export function evaluateGhostMatch(typed: string, target: string): {
  matchedChars: number;
  totalChars: number;
  pct: number;
  firstMismatchIdx: number;
  isComplete: boolean;
} {
  const a = (typed || '').replace(/\r\n/g, '\n');
  const b = (target || '').replace(/\r\n/g, '\n');
  if (!b.length) {
    return { matchedChars: 0, totalChars: 0, pct: 0, firstMismatchIdx: -1, isComplete: false };
  }

  let matched = 0;
  let firstMismatchIdx = -1;
  const minLen = Math.min(a.length, b.length);
  for (let i = 0; i < minLen; i++) {
    if (a[i] === b[i]) {
      matched += 1;
    } else if (firstMismatchIdx === -1) {
      firstMismatchIdx = i;
    }
  }
  const pct = Math.min(100, Math.round((matched / b.length) * 100));
  return {
    matchedChars: matched,
    totalChars: b.length,
    pct,
    firstMismatchIdx,
    isComplete: a.trim() === b.trim(),
  };
}

/**
 * Idea 5: 3x Muscle-Memory Micro-Drill generator for the active lesson's syntax pattern.
 */
export function build3xDrillsForLesson(lesson: FocusLessonMeta): MicroDrillRound[] {
  const bp = lesson.syntaxBlueprint || '';
  if (lesson.trackKey === 'js' || lesson.trackKey === 'angular') {
    if (/filter/.test(bp) && /map/.test(bp)) {
      return [
        {
          prompt: 'جولة 1 (أسعار متجر): صفِّ prices >= 100 ثم اضربها في 2 بالتسلسل.',
          shape: 'prices.filter(p => ...).map(p => ...)',
          rx: /prices\.filter\s*\([^)]*100[^)]*\)\s*\.map\s*\([^)]*\*\s*2[^)]*\)/,
        },
        {
          prompt: 'جولة 2 (أعمار): صفِّ ages >= 18 ثم أضف 1 لكل عمر بالتسلسل.',
          shape: 'ages.filter(a => ...).map(a => ...)',
          rx: /ages\.filter\s*\([^)]*18[^)]*\)\s*\.map\s*\([^)]*\+\s*1[^)]*\)/,
        },
        {
          prompt: 'جولة 3 (درجات): صفِّ scores >= 50 ثم اضربها في 2 بالتسلسل.',
          shape: 'scores.filter(s => ...).map(s => ...)',
          rx: /scores\.filter\s*\([^)]*50[^)]*\)\s*\.map\s*\([^)]*\*\s*2[^)]*\)/,
        },
      ];
    }
    if (/\$\{/.test(bp)) {
      return [
        {
          prompt: 'جولة 1 (ترحيب): اكتب قالب نصي بحقن المتغير name داخل باك تيك.',
          shape: '`Hello ${name}`',
          rx: /`[^`]*\$\{\s*name\s*\}[^`]*`/,
        },
        {
          prompt: 'جولة 2 (فاتورة): اكتب قالب نصي بحقن المتغير price داخل باك تيك.',
          shape: '`Price: ${price}`',
          rx: /`[^`]*\$\{\s*price\s*\}[^`]*`/,
        },
        {
          prompt: 'جولة 3 (درجة): اكتب قالب نصي بحقن user و grade معاً.',
          shape: '`... ${user} ... ${grade}`',
          rx: /`[^`]*\$\{\s*user\s*\}[^`]*\$\{\s*grade\s*\}[^`]*`/,
        },
      ];
    }
    return [
      {
        prompt: 'جولة 1 (تثبيت السنتكس): اكتب النمط الأساسي لهذا الدرس بيدك.',
        shape: bp || 'الصياغة القياسية للدرس',
        rx: /\S{4,}/,
      },
      {
        prompt: 'جولة 2 (سياق جديد — متجر/أسعار): أعد كتابة نفس النمط باستخدام متغير price أو item.',
        shape: bp || 'الصياغة القياسية للدرس',
        rx: /(price|item|\w+\s*(=|=>|\())/i,
      },
      {
        prompt: 'جولة 3 (الاختبار النهائي من الذاكرة): اكتب السطر كاملاً بدون تردد!',
        shape: 'من ذاكرتك العضلية مباشرة',
        rx: /\S{4,}/,
      },
    ];
  }

  return [
    {
      prompt: `جولة 1: اكتب الصياغة القياسية للدرس بيدك: ${bp}`,
      shape: bp || 'الصياغة القياسية',
      rx: /\S{4,}/,
    },
    {
      prompt: 'جولة 2: أعد كتابتها الآن بسرعة وثقة لترسيخ الذاكرة العضلية.',
      shape: bp || 'الصياغة القياسية',
      rx: /\S{4,}/,
    },
    {
      prompt: 'جولة 3 (بدون تلميح): اكتب الصياغة من ذاكرتك كاملة!',
      shape: 'من ذاكرتك مباشرة',
      rx: /\S{4,}/,
    },
  ];
}
