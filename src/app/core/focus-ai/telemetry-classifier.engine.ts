/**
 * Models 2, 3 & 4: Sensor-Free Telemetry Fusion, 10-Signal Implicit AI Root-Cause Diagnosis,
 * Boredom & Cognitive Load Classifier, and Adaptive UI Decision Planner.
 * Zero questionnaires required — works with or without webcam enabled.
 */

import {
  ClassifierInput,
  ClassifierOutput,
  CognitiveStateCode,
  ImplicitRootCauseResult,
  ImplicitSignals,
} from './types';

export function inferImplicitRootCause(sig: ImplicitSignals): ImplicitRootCauseResult {
  const wheelSpinScore = Math.min(
    100,
    (sig.failedRuns >= 2 && sig.hintsUsed === 0 ? 35 : sig.failedRuns * 12) +
      sig.sameErrorStreak * 25 +
      sig.abandonedAttempts * 22 +
      sig.reReadCount * 14 +
      (sig.backspaceRatio > 35 ? 18 : 0) +
      (sig.camFurrow || 0) * 0.35
  );

  const boredomScore = Math.min(
    100,
    (sig.scrollRoamingScore || 0) * 0.72 +
      (sig.fastSkip ? 30 : 0) +
      ((sig.charsTypedSinceRun || 0) === 0 && sig.scrollRoamingScore > 40 ? 20 : 0)
  );

  const distractionScore = Math.min(
    100,
    sig.tabSwitchCount * 32 +
      (sig.idleSec >= 25 ? Math.min(45, (sig.idleSec - 20) * 1.5) : 0) +
      (sig.camGazeOff || 0) * 0.5
  );

  const flowScore = Math.max(5, 100 - Math.max(wheelSpinScore, boredomScore, distractionScore));

  let code: CognitiveStateCode = 'flow';
  let title = 'تدفق وتركيز مستقر (Flow)';
  let reason = 'تفاعلك مع المحرر والشرح متوازن ولا توجد علامات تعثّر أو ضجر أو تشتت.';
  let intervention = 'الاستمرار بحرية دون مقاطعة (حماية التدفق الذهني).';
  let confidence = 88;

  if (wheelSpinScore >= 52 && wheelSpinScore >= boredomScore && wheelSpinScore >= distractionScore) {
    code = 'overload';
    confidence = Math.min(97, Math.round(68 + wheelSpinScore * 0.28));
    const clues: string[] = [];
    if (sig.reReadCount > 0) clues.push(`الرجوع لقراءة السؤال ${sig.reReadCount} مرات`);
    if (sig.abandonedAttempts > 0) clues.push(`${sig.abandonedAttempts} محاولات غير مكتملة`);
    if (sig.sameErrorStreak > 0) clues.push(`تكرار نفس الخطأ (${sig.sameErrorStreak})`);
    if (sig.failedRuns >= 2 && sig.hintsUsed === 0)
      clues.push('محاولات فاشلة متتالية دون طلب تلميح (Wheel-Spinning)');
    if ((sig.camFurrow || 0) > 45) clues.push('تقطيب حاجبين ملحوظ بالكاميرا');
    title = 'استصعاب وحمل ذاكرة عاملة (Wheel-Spinning)';
    reason = `استنتج النموذج تعثّراً مفاهيمياً بناءً على: ${clues.join(' + ') || 'ارتفاع مؤشر الحمل الذهني'}.`;
    intervention =
      'تخفيف الحمل المعرفي عبر تفعيل وضع التركيز + عرض هيكل السنتكس ومثال محلول لإزالة عائق الصياغة.';
  } else if (boredomScore >= 50 && boredomScore >= distractionScore) {
    code = 'boredom';
    confidence = Math.min(95, Math.round(65 + boredomScore * 0.28));
    title = 'ضجر / زهق من وتيرة الدرس (Boredom)';
    reason = `رصد النموذج تمريراً عشوائياً سريعاً (${Math.round(sig.scrollRoamingScore)}%) مع ضعف التفاعل الكتابي، ما يدل على أن المحتوى أسهل أو أبطأ من مستواك.`;
    intervention = 'اختصار الشرح النظري تلقائياً وفتح تحدي السرعة الإضافي لكسر الرتابة.';
  } else if (distractionScore >= 50) {
    code = 'external';
    confidence = Math.min(96, Math.round(66 + distractionScore * 0.28));
    const dClues: string[] = [];
    if (sig.tabSwitchCount > 0) dClues.push(`تبديل التبويب ${sig.tabSwitchCount} مرة`);
    if (sig.idleSec >= 25) dClues.push(`توقف بلا تفاعل لمدة ${sig.idleSec} ثانية`);
    if ((sig.camGazeOff || 0) > 45) dClues.push('انحراف النظر عن الشاشة');
    title = 'تشتت خارجي / سرحان (Distraction)';
    reason = `رصد النموذج انقطاعاً عن الدرس بسبب: ${dClues.join(' + ') || 'انخفاض الانتباه البصري'}.`;
    intervention =
      'تنبيه محيطي هادئ (إطار يتنفس بلا نوافذ مزعجة) مع تمييز آخر سطر توقفت عنده لاستعادة التركيز.';
  }

  return {
    code,
    confidence,
    title,
    reason,
    intervention,
    scores: {
      flow: Math.round(flowScore),
      wheelSpin: Math.round(wheelSpinScore),
      boredom: Math.round(boredomScore),
      distraction: Math.round(distractionScore),
    },
  };
}

export function classifyBoredomAndCognitiveLoad(input: ClassifierInput): ClassifierOutput {
  const boredomRaw =
    (input.scrollRoaming || 0) * 0.55 +
    (input.deliberateBias || 0) * 25 +
    (input.fastSkip ? 30 : 0);

  const overloadRaw =
    (input.backspaceRatio || 0) * 0.55 +
    Math.min(40, (input.failedRuns || 0) * 18) +
    (input.browFurrow || 0) * 0.35 +
    Math.min(25, (input.backtracks || 0) * 8) +
    (input.spontaneousBias || 0) * 18;

  const externalRaw =
    Math.min(60, (input.tabSwitches || 0) * 28) + (input.gazeOffPct || 0) * 0.45;

  const boredomPct = Math.max(0, Math.min(100, Math.round(boredomRaw)));
  const overloadPct = Math.max(0, Math.min(100, Math.round(overloadRaw)));
  const externalPct = Math.max(0, Math.min(100, Math.round(externalRaw)));

  let verdict: CognitiveStateCode = 'flow';
  if (overloadPct >= 58 && overloadPct >= boredomPct && overloadPct >= externalPct) {
    verdict = 'overload';
  } else if (boredomPct >= 55 && boredomPct >= externalPct) {
    verdict = 'boredom';
  } else if (externalPct >= 55) {
    verdict = 'external';
  }

  return { state: verdict, boredomPct, overloadPct, externalPct };
}
