import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerProgressResult } from "../models/learner-progress";

type ProgressReadError = Extract<LearnerProgressResult, { ok: false }>["error"];

export function learnerProgressErrorText(
  appearance: AppearancePreferencesService,
  error: ProgressReadError | null
): string {
  switch (error) {
    case "storage-unavailable":
      return appearance.text("تخزين المتصفح غير متاح؛ لم نتمكن من قراءة تقدمك.", "Browser storage is unavailable, so progress could not be read.");
    case "invalid-json":
    case "invalid-progress-state":
      return appearance.text("تعذر تحليل سجل التقدم؛ لم نعرض أرقامًا بديلة.", "The saved progress record could not be parsed; no replacement figures were shown.");
    case "invalid-registry":
      return appearance.text("قائمة ملفات المتعلمين غير صالحة؛ لم نغيّرها.", "The learner profile registry is invalid; it was not changed.");
    case "unknown-profile":
      return appearance.text("ملف المتعلم النشط غير موجود في القائمة المحفوظة.", "The active learner profile is not in the saved registry.");
    default:
      return appearance.text("تعذر قراءة تقدم المتعلم.", "Learner progress could not be read.");
  }
}
