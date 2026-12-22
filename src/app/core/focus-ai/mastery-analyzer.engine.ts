/**
 * Model 6: Mastery, Neglected Lessons & Prerequisite Gap Analyzer
 * Works dynamically across ANY track set (e.g. all 6 tracks / 614 lessons in learn-step.dev).
 * Priority order for Smart Next-Best-Lesson recommendation:
 *   1. Prerequisite Gap in active track (skipped/neglected earlier lesson)
 *   2. Struggled Lesson (>= 2 attempts without solving)
 *   3. Neglected Lesson in any track
 *   4. Scaffolded Lesson ready for Blank-Slate proof
 *   5. Next Unseen Lesson in active track
 */

import {
  FocusLessonMeta,
  LessonMasteryRecord,
  MasteryAnalysisResult,
  MasteryTarget,
  TrackKey,
} from './types';

export function analyzeMasteryAndRecommend(
  historyMap: Record<string, LessonMasteryRecord>,
  curriculumByTrack: Record<TrackKey, FocusLessonMeta[]>,
  currentTrackKey: TrackKey,
  currentIdx: number
): MasteryAnalysisResult {
  const stats = {
    total: 0,
    solved: 0,
    solvedFree: 0,
    solvedScaffold: 0,
    neglected: 0,
    struggled: 0,
    unseen: 0,
  };

  const neglectedList: MasteryTarget[] = [];
  const struggledList: MasteryTarget[] = [];
  const reviewFreeList: MasteryTarget[] = [];
  let prereqGap: MasteryTarget | null = null;

  const trackKeys = Object.keys(curriculumByTrack);

  for (const tk of trackKeys) {
    const arr = curriculumByTrack[tk] || [];
    stats.total += arr.length;

    let highestVisited = -1;
    arr.forEach((lesson, idx) => {
      const rec = historyMap[lesson.id];
      if (rec && (rec.opened || rec.solved || (rec.attempts || 0) > 0)) {
        highestVisited = idx;
      }
    });
    if (tk === currentTrackKey && currentIdx > highestVisited) {
      highestVisited = currentIdx;
    }

    arr.forEach((lesson, idx) => {
      const rec = historyMap[lesson.id] || {};
      if (rec.solved) {
        stats.solved += 1;
        if (rec.scaffoldUsed) {
          stats.solvedScaffold += 1;
          reviewFreeList.push({ track: tk, idx, lesson });
        } else {
          stats.solvedFree += 1;
        }
      } else if ((rec.attempts || 0) >= 2) {
        stats.struggled += 1;
        struggledList.push({ track: tk, idx, lesson });
      } else if (
        idx < highestVisited ||
        (rec.opened && (tk !== currentTrackKey || idx !== currentIdx))
      ) {
        stats.neglected += 1;
        neglectedList.push({ track: tk, idx, lesson });
        if (tk === currentTrackKey && idx < currentIdx && !prereqGap) {
          prereqGap = { track: tk, idx, lesson };
        }
      } else {
        stats.unseen += 1;
      }
    });
  }

  let recommendation: MasteryTarget | null = null;
  let reason = '';

  const gap = prereqGap as MasteryTarget | null;
  if (gap) {
    recommendation = gap;
    reason = `فجوة تأسيسية: تجاوزتَ «${gap.lesson.title}» وهو أساس مهم للدرس الحالي — أنصح بسدّها الآن.`;
  } else if (struggledList.length > 0) {
    recommendation = struggledList[0];
    reason = `درس متعثّر: حاولت في «${recommendation.lesson.title}» دون إكمال — عُد له مع الكود الشبح أو تدريب 3× لتجاوزه بسرعة.`;
  } else if (neglectedList.length > 0) {
    recommendation = neglectedList[0];
    reason = `درس مُهمَل: فتحتَ أو تجاوزتَ «${recommendation.lesson.title}» — إكماله يغلق فجوة في مسارك.`;
  } else if (reviewFreeList.length > 0) {
    recommendation = reviewFreeList[0];
    reason = `بوابة الإثبات الحر: حللتَ «${recommendation.lesson.title}» بمساعدة — أعد كتابته حراً لتثبيته للعمل الفعلي.`;
  } else {
    const curArr = curriculumByTrack[currentTrackKey] || [];
    if (curArr.length > 0) {
      const nextIdx = Math.min(curArr.length - 1, currentIdx + 1);
      recommendation = { track: currentTrackKey, idx: nextIdx, lesson: curArr[nextIdx] };
      reason = `مسارك نظيف بلا فجوات! الخطوة التالية المقترحة: «${recommendation.lesson.title}».`;
    }
  }

  return {
    stats,
    masteryPct: stats.total > 0 ? Math.round((stats.solved / stats.total) * 100) : 0,
    recommendation,
    reason,
    neglectedList,
    struggledList,
    reviewFreeList,
  };
}
