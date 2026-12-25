import { AccountCloudService } from "../../core/services/account-cloud.service";
import { AngularWorkspaceStorageService } from "../../core/services/angular-workspace-storage.service";
import { ConfirmationService } from "../../core/services/confirmation.service";
import {
  AccountSnapshot,
  MAX_ACCOUNT_BYTES,
  emptySnapshot,
  isLearnerId,
  isLearningKey,
  sortedSnapshot,
  validSnapshot
} from "../../core/data/account-cloud-data";
import { AngularWorkspaceRecord } from "../../shared/models/angular-workspace";
import { AccountCloudPanelComponent } from "./account-cloud-panel.component";
import { ModelPanelComponent } from "./model-panel.component";
import { SyncPanelComponent } from "./sync-panel.component";
import { LocalTutorService } from "../../core/services/local-tutor.service";
import { LearningFeedbackService } from "../../core/services/learning-feedback.service";
import { ProfileManagerService, ProfileResult } from "../../core/services/profile-manager.service";
import { LEARNER_STORAGE, LearnerStorageService } from "../../core/services/learner-storage.service";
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
  private readonly storage = inject(LEARNER_STORAGE) as Storage | null;
  private readonly workspaces = inject(AngularWorkspaceStorageService);
  private readonly confirmation = inject(ConfirmationService);
  readonly manager = inject(ProfileManagerService);
  readonly profiles = this.reader.profiles();
  readonly active = this.reader.activeProfile();
  readonly profileNotice = signal("");
  readonly backupBusy = signal(false);
  readonly backupNotice = signal("");
  readonly backupError = signal("");

  async exportLocalBackup(): Promise<void> {
    if (this.backupBusy()) return;
    this.backupBusy.set(true);
    this.backupNotice.set("");
    this.backupError.set("");
    try {
      const snapshot = await this.captureLocalSnapshot();
      const serialized = JSON.stringify(snapshot, null, 2);
      if (new TextEncoder().encode(serialized).length > MAX_ACCOUNT_BYTES) {
        throw new Error("size");
      }
      const date = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(new Blob([serialized], { type: "application/json;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `learnstep-backup-${date}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      this.backupNotice.set(this.preferences.text(
        `تم تصدير النسخة الاحتياطية (${this.formatCount(Object.keys(snapshot.local).length)} سجل).`,
        `Backup exported (${this.formatCount(Object.keys(snapshot.local).length)} records).`
      ));
    } catch {
      this.backupError.set(this.preferences.text(
        "تعذّر تصدير النسخة الاحتياطية المحلية.",
        "Could not export local backup."
      ));
    } finally {
      this.backupBusy.set(false);
    }
  }

  async importLocalBackup(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = "";
    if (!file || this.backupBusy()) return;
    this.backupBusy.set(true);
    this.backupNotice.set("");
    this.backupError.set("");
    try {
      if (file.size === 0 || file.size > MAX_ACCOUNT_BYTES) {
        this.backupError.set(this.preferences.text(
          "حجم الملف غير صالح (الحد الأقصى 4 ميجابايت).",
          "Invalid file size (maximum 4 MB)."
        ));
        return;
      }
      const rawText = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        this.backupError.set(this.preferences.text(
          "الملف ليس بصيغة JSON صالحة.",
          "The file is not valid JSON."
        ));
        return;
      }
      if (!this.validateBackupSchema(parsed)) {
        this.backupError.set(this.preferences.text(
          "بنية النسخة الاحتياطية غير مطابقة للـ schema المطلوبة؛ لم تُستبدل أي بيانات.",
          "Backup schema validation failed; no data was overwritten."
        ));
        return;
      }
      const count = Object.keys(parsed.local).length;
      const wsCount = Object.keys(parsed.workspaces).length;
      const confirmed = await this.confirmation.ask(
        this.preferences.text("استعادة النسخة الاحتياطية؟", "Restore local backup?"),
        this.preferences.text(
          `سيتم استبدال بيانات التعلّم الحالية بـ ${this.formatCount(count)} سجل محلي و${this.formatCount(wsCount)} مساحة عمل.`,
          `Current learning data will be replaced with ${this.formatCount(count)} local records and ${this.formatCount(wsCount)} workspaces.`
        ),
        this.preferences.text("استعادة النسخة", "Restore backup")
      );
      if (!confirmed) return;
      if (!this.storage) throw new Error("storage");
      const prior = await this.captureLocalSnapshot();
      const updatedWorkspaces: string[] = [];
      try {
        for (const [id, value] of Object.entries(parsed.workspaces)) {
          const writeResult = await this.workspaces.write(id, value as AngularWorkspaceRecord);
          if (!writeResult.ok) throw new Error("workspace");
          updatedWorkspaces.push(id);
        }
        for (const key of Object.keys(prior.local)) {
          if (!(key in parsed.local)) this.storage.removeItem(key);
        }
        for (const [key, value] of Object.entries(parsed.local)) {
          this.storage.setItem(key, value);
        }
      } catch {
        for (const key of Object.keys(parsed.local)) {
          if (!(key in prior.local)) this.storage.removeItem(key);
        }
        for (const [key, value] of Object.entries(prior.local)) {
          this.storage.setItem(key, value);
        }
        for (const id of updatedWorkspaces) {
          if (prior.workspaces[id]) {
            await this.workspaces.write(id, prior.workspaces[id] as AngularWorkspaceRecord);
          }
        }
        throw new Error("restore");
      }
      this.preferences.refreshStars();
      window.dispatchEvent(new Event("steplearn:progress-imported"));
      this.backupNotice.set(this.preferences.text(
        "تم التحقق من الـ schema واستعادة النسخة الاحتياطية بنجاح.",
        "Schema validated and local backup restored."
      ));
    } catch {
      this.backupError.set(this.preferences.text(
        "تعذّر استعادة النسخة الاحتياطية؛ تم التراجع لحماية بياناتك.",
        "Could not restore backup; changes were rolled back to protect your data."
      ));
    } finally {
      this.backupBusy.set(false);
    }
  }

  private async captureLocalSnapshot(): Promise<AccountSnapshot> {
    if (!this.storage) throw new Error("storage");
    const snapshot = emptySnapshot();
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (isLearningKey(key)) {
        const entry = this.storage.getItem(key);
        if (entry !== null) snapshot.local[key] = entry;
      }
    }
    const profiles = this.reader.profiles();
    if (!profiles.ok) throw new Error("profiles");
    for (const profile of profiles.value) {
      const result = await this.workspaces.read(profile.id);
      if (!result.ok) throw new Error("workspace");
      if (result.value !== null) snapshot.workspaces[profile.id] = result.value;
    }
    if (!validSnapshot(snapshot)) throw new Error("invalid_snapshot");
    return sortedSnapshot(snapshot);
  }

  private validateBackupSchema(value: unknown): value is AccountSnapshot {
    if (!validSnapshot(value)) return false;
    const isPlainRecord = (v: unknown): v is Record<string, unknown> =>
      v !== null && typeof v === "object" && !Array.isArray(v);
    for (const [key, raw] of Object.entries(value.local)) {
      if (key === "khotwa-active-learner-v1") {
        if (!isLearnerId(raw)) return false;
        continue;
      }
      let inner: unknown;
      try {
        inner = JSON.parse(raw);
      } catch {
        return false;
      }
      if (inner === null || typeof inner !== "object") return false;
      if (key === "khotwa-learners-v1") {
        if (!isPlainRecord(inner) || !Array.isArray(inner["profiles"])) return false;
      } else if (key.startsWith("learnstep-certificates-v1:")) {
        if (!isPlainRecord(inner) || inner["version"] !== 1 || !Array.isArray(inner["items"])) return false;
      } else if (key.startsWith("steplearn-csharp-v1:")) {
        if (!isPlainRecord(inner) || inner["version"] !== 1 || !isPlainRecord(inner["lessons"])) return false;
      }
    }
    return true;
  }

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
