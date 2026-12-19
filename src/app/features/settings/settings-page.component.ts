import {AccountCloudService} from "../../core/services/account-cloud.service";
import {AccountCloudPanelComponent} from "./account-cloud-panel.component";
import {ModelPanelComponent} from "./model-panel.component";
import { SyncPanelComponent } from "./sync-panel.component";
import { LocalTutorService } from "../../core/services/local-tutor.service";
import { LearningFeedbackService } from "../../core/services/learning-feedback.service";
import { ProfileManagerService, ProfileResult } from "../../core/services/profile-manager.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { Component, inject, signal } from "@angular/core";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import {
  APPEARANCE_FONTS,
  APPEARANCE_THEMES,
  AppearanceFont,
  AppearanceTheme,
  LineSpacing,
  TextSize,
  UiLanguage
} from "../../shared/models/appearance-preferences";

const TEXT_SIZES: readonly TextSize[] = ["small", "normal", "large", "extra-large"];
const LINE_SPACINGS: readonly LineSpacing[] = ["normal", "roomy"];
const LANGUAGES: readonly UiLanguage[] = ["ar", "en"];

function selectedValue<T extends string>(event: Event, choices: readonly T[]): T | null {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) return null;
  return choices.find(choice => choice === target.value) ?? null;
}

@Component({
  imports: [SyncPanelComponent, ModelPanelComponent, AccountCloudPanelComponent],
  selector: "learnstep-settings-page",
  styleUrl: "./settings-page.component.css",
  templateUrl: "./settings-page.component.html"
})
export class SettingsPageComponent {
  readonly cloud=inject(AccountCloudService);
  readonly tutor = inject(LocalTutorService);
  constructor() { this.tutor.refreshProfile(); }
  readonly preferences = inject(AppearancePreferencesService);
  private readonly feedback = inject(LearningFeedbackService);
  readonly soundNotice = signal("");
  async sampleSound() {
    const played = await this.feedback.chime();
    this.soundNotice.set(played ? this.preferences.text("تم تشغيل النغمة", "Chime played") : this.preferences.text("الصوت غير متاح", "Sound unavailable"));
  }
  private readonly reader = inject(LearnerStorageService);
  readonly manager = inject(ProfileManagerService);
  readonly profiles = this.reader.profiles();
  readonly active = this.reader.activeProfile();
  readonly profileNotice = signal("");

  applyProfile(result: ProfileResult): void {
    // Recreate the profile-bound practice bridge and preference caches together.
    if (result === "ok") { window.location.reload(); return; }
    const messages = {
      invalid:["راجع الاسم أو الملف المحدد","Check the name or selected profile"],
      duplicate:["الاسم مستخدم بالفعل","This name is already taken"],
      limit:["وصلت للحد الأقصى للملفات","Profile limit reached"],
      failed:["تعذّر تحديث الملفات. راجع التخزين.","Could not update profiles. Check storage."],
      partial:["راجع قائمة الملفات بعد إعادة التحميل","Reload to check the profile list"]
    };
    this.profileNotice.set(this.preferences.text(messages[result][0],messages[result][1]));
  }

  readonly themes = APPEARANCE_THEMES;
  readonly fonts = APPEARANCE_FONTS;
  readonly status = signal("");

  setTheme(theme: AppearanceTheme): void {
    this.report(this.preferences.setTheme(theme));
  }

  setFont(event: Event): void {
    const font = selectedValue(event, APPEARANCE_FONTS.map(option => option.id));
    if (font) this.report(this.preferences.setFont(font));
  }

  setLanguage(event: Event): void {
    const language = selectedValue(event, LANGUAGES);
    if (language) this.report(this.preferences.setLanguage(language));
  }

  setSize(event: Event): void {
    const size = selectedValue(event, TEXT_SIZES);
    if (size) this.report(this.preferences.setSize(size));
  }

  setSpacing(event: Event): void {
    const spacing = selectedValue(event, LINE_SPACINGS);
    if (spacing) this.report(this.preferences.setSpacing(spacing));
  }

  setSound(event: Event): void {
    this.soundNotice.set("");
    if (event.target instanceof HTMLInputElement) this.report(this.preferences.setSound(event.target.checked));
  }

  reset(): void {
    this.report(this.preferences.reset());
  }

  lockedLabel(stars: number): string {
    const count = new Intl.NumberFormat(this.preferences.locale() === "en" ? "en-US" : "ar-EG").format(stars);
    return this.preferences.text(`تُفتح عند ${count} نجوم`, `Unlocks at ${count} stars`);
  }

  formatCount(value: number): string {
    return new Intl.NumberFormat(this.preferences.locale() === "en" ? "en-US" : "ar-EG").format(value);
  }

  styleName(style: "visual" | "steps" | "example"): string {
    const labels: Record<"visual" | "steps" | "example", [string, string]> = {
      visual: ["بصري (خرائط وجداول)", "Visual (maps & tables)"],
      steps: ["تدريجي (خطوة بخطوة)", "Step-by-step trace"],
      example: ["مثال مصغّر ومقارنة", "Mini-example comparison"]
    };
    return this.preferences.text(...labels[style]);
  }

  weaknessName(family: "syntax" | "names" | "trace" | "concept"): string {
    const labels: Record<"syntax" | "names" | "trace" | "concept", [string, string]> = {
      syntax: ["الصياغة وعلامات الإغلاق", "Syntax & delimiters"],
      names: ["الأسماء والأنواع والنطاق", "Names, types & scope"],
      trace: ["تتبّع التنفيذ والناتج", "Execution & output trace"],
      concept: ["فهم المفهوم", "Concept understanding"]
    };
    return this.preferences.text(...labels[family]);
  }

  skillLabel(topic: string, fallbackAr: string): string {
    if (this.preferences.locale() !== "en") return fallbackAr;
    const en: Record<string, string> = {
      loop: "Loop boundaries",
      index: "Array indexing",
      assign: "Value updates",
      join: "SQL key joins",
      filter: "Row filtering",
      html: "Element IDs",
      css: "Inner spacing",
      binding: "Template binding",
      branch: "Conditionals",
      func: "Functions & return",
      object: "Objects & properties",
      collection: "Collections & structures",
      algo: "Search & algorithms",
      aggregate: "SQL aggregation",
      order: "Sorting & limits",
      schema: "Keys & transactions",
      structure: "Page structure",
      forms: "Forms & inputs",
      media: "Links, tables & media",
      selector: "CSS selectors",
      flexgrid: "Flexbox & Grid",
      box: "Box model & units",
      signal: "Reactive Signals",
      component: "Components & routing"
    };
    return en[topic] ?? fallbackAr;
  }

  setTutorEnabled(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.tutor.toggle(event.target.checked);
    }
  }

  setTutorStyle(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.tutor.setStyleMode(event.target.value);
    }
  }

  private report(result: ReturnType<AppearancePreferencesService["setLanguage"]>): void {
    if (!result.ok && result.error === "locked-option") {
      this.status.set(this.preferences.text("هذا الخيار مقفل حتى تجمع نجومًا أكثر.", "Earn more stars to unlock this option."));
      return;
    }
    this.status.set(result.ok
      ? this.preferences.text("حُفظت إعداداتك على هذا الجهاز.", "Your preferences were saved on this device.")
      : this.preferences.text("تعذّر حفظ الإعدادات؛ قد يكون تخزين المتصفح غير متاح.", "Preferences could not be saved because browser storage is unavailable."));
  }
}
