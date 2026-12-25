import { Component, OnInit, inject, signal } from "@angular/core";
import { DomSanitizer, SafeHtml } from "@angular/platform-browser";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { LearnerGrowthReadResult, LearnerGrowthService } from "../../../core/services/learner-growth.service";
import { LearnerGrowthProjectPart, LearnerGrowthReadModel } from "../../../shared/models/learner-growth";

type WorkspaceTab = "html" | "css" | "js" | "sql";

@Component({
  selector: "learnstep-saved-project-data",
  styleUrl: "./saved-project-data.component.css",
  templateUrl: "./saved-project-data.component.html"
})
export class SavedProjectDataComponent implements OnInit {
  private readonly growthReader = inject(LearnerGrowthService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly appearance = inject(AppearancePreferencesService);

  readonly growth = signal<LearnerGrowthReadModel | null>(null);
  readonly loading = signal(true);
  readonly error = signal<Extract<LearnerGrowthReadResult, { ok: false }>["error"] | null>(null);

  readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  readonly mergedHtml = signal("");
  readonly mergedCss = signal("");
  readonly mergedJs = signal("");
  readonly mergedSql = signal("");
  readonly activeTab = signal<WorkspaceTab>("html");
  readonly previewDoc = signal<SafeHtml | null>(null);
  readonly previewVisible = signal(false);
  readonly exportingZip = signal(false);
  readonly workspaceNotice = signal("");

  readonly tabs: readonly { id: WorkspaceTab; label: string }[] = [
    { id: "html", label: "HTML" },
    { id: "css", label: "CSS" },
    { id: "js", label: "JS" },
    { id: "sql", label: "SQL" }
  ];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    const result = this.growthReader.read();
    if (result.ok) {
      this.growth.set(result.value);
      this.error.set(null);
      const codeParts = (result.value?.projectParts ?? []).filter(part => !!part.code?.trim());
      this.selectedIds.set(new Set(codeParts.map(part => part.id)));
      if (
        codeParts.length > 0 &&
        !this.mergedHtml() &&
        !this.mergedCss() &&
        !this.mergedJs() &&
        !this.mergedSql()
      ) {
        this.mergeSelectedParts(false);
      }
    } else {
      this.growth.set(null);
      this.selectedIds.set(new Set());
      this.error.set(result.error);
    }
    this.loading.set(false);
  }

  hasSavedProjectData(): boolean {
    const model = this.growth();
    const data = model?.projectData;
    return !!data && (
      model.projectParts.length > 0 ||
      data.todos.length > 0 ||
      data.note.length > 0 ||
      data.gallery.length > 0 ||
      data.pageSection.title !== "ما أتعلمه الآن" ||
      data.pageSection.description !== "أبني صفحة شخصية خطوة خطوة."
    );
  }

  recentProjectParts(): readonly LearnerGrowthProjectPart[] {
    return [...(this.growth()?.projectParts ?? [])].reverse();
  }

  isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  togglePartSelection(id: string): void {
    this.selectedIds.update(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  selectedCount(): number {
    return this.selectedIds().size;
  }

  mergeSelectedParts(announce = true): void {
    const selected = this.selectedPartsWithCode();
    const buckets: Record<WorkspaceTab, string[]> = { html: [], css: [], js: [], sql: [] };
    for (const part of selected) {
      const tab = this.tabForCourse(part.course);
      const header = this.commentHeader(tab, part.label);
      buckets[tab].push(`${header}\n${part.code!.trim()}`);
    }
    this.mergedHtml.set(buckets.html.join("\n\n"));
    this.mergedCss.set(buckets.css.join("\n\n"));
    this.mergedJs.set(buckets.js.join("\n\n"));
    this.mergedSql.set(buckets.sql.join("\n\n"));

    if (!this.activeTabHasContent()) {
      const firstNonEmpty = this.tabs.find(tab => buckets[tab.id].length > 0)?.id ?? "html";
      this.activeTab.set(firstNonEmpty);
    }
    if (this.previewVisible()) {
      this.refreshPreview();
    }
    if (announce) {
      this.workspaceNotice.set(
        selected.length
          ? this.appearance.text(`تم دمج ${selected.length} لبنات في مساحة التحرير.`, `Merged ${selected.length} pieces into the editor.`)
          : this.appearance.text("اختر لبنة واحدة على الأقل تحتوي على كود للدمج.", "Select at least one code piece to merge.")
      );
    }
  }

  activeCode(): string {
    switch (this.activeTab()) {
      case "html": return this.mergedHtml();
      case "css": return this.mergedCss();
      case "js": return this.mergedJs();
      case "sql": return this.mergedSql();
    }
  }

  updateActiveCode(value: string): void {
    const clipped = value.slice(0, 30000);
    switch (this.activeTab()) {
      case "html": this.mergedHtml.set(clipped); break;
      case "css": this.mergedCss.set(clipped); break;
      case "js": this.mergedJs.set(clipped); break;
      case "sql": this.mergedSql.set(clipped); break;
    }
  }

  togglePreview(): void {
    if (this.previewVisible()) {
      this.previewVisible.set(false);
      return;
    }
    this.refreshPreview();
    this.previewVisible.set(true);
  }

  refreshPreview(): void {
    const html = this.buildStandaloneHtml(false);
    this.previewDoc.set(this.sanitizer.bypassSecurityTrustHtml(html));
    this.workspaceNotice.set(this.appearance.text("تم تحديث المعاينة الآمنة.", "Safe preview updated."));
  }

  async exportZip(): Promise<void> {
    if (this.exportingZip()) return;
    this.exportingZip.set(true);
    this.workspaceNotice.set("");
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      zip.file("index.html", this.buildStandaloneHtml(true));
      zip.file("styles.css", this.mergedCss());
      zip.file("app.js", this.mergedJs());
      if (this.mergedSql().trim()) {
        zip.file("queries.sql", this.mergedSql());
      }
      const selected = this.selectedPartsWithCode();
      selected.forEach((part, index) => {
        const number = String(index + 1).padStart(3, "0");
        const content = [
          `# ${part.label} (${this.projectCourseLabel(part.course)})`,
          part.objective ? `Objective: ${part.objective}` : "",
          part.note ? `Note: ${part.note}` : "",
          "",
          part.code ?? ""
        ].join("\n").trimEnd();
        zip.file(`snippets/${number}.txt`, content);
      });
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "learnstep-project-blocks.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      this.workspaceNotice.set(this.appearance.text("تم تصدير حزمة ZIP بنجاح.", "ZIP archive exported."));
    } catch {
      this.workspaceNotice.set(this.appearance.text("تعذر تصدير ملف ZIP. حاول مرة أخرى.", "Could not export ZIP archive. Try again."));
    } finally {
      this.exportingZip.set(false);
    }
  }

  hasWorkspaceContent(): boolean {
    return !!(
      this.mergedHtml().trim() ||
      this.mergedCss().trim() ||
      this.mergedJs().trim() ||
      this.mergedSql().trim()
    );
  }

  projectCourseLabel(course: LearnerGrowthProjectPart["course"]): string {
    const labels: Record<LearnerGrowthProjectPart["course"], [string, string]> = {
      html: ["HTML", "HTML"],
      css: ["CSS", "CSS"],
      js: ["JavaScript", "JavaScript"],
      database: ["قواعد البيانات", "SQL"],
      "": ["مشروع عام", "General project"]
    };
    const [arabic, english] = labels[course];
    return this.appearance.text(arabic, english);
  }

  errorCopy(): string {
    const value = this.error();
    const messages: Record<Extract<LearnerGrowthReadResult, { ok: false }>["error"], [string, string]> = {
      "storage-unavailable": ["تخزين المتصفح غير متاح؛ تعذر قراءة بيانات المشروع.", "Browser storage is unavailable; saved project data could not be read."],
      "invalid-json": ["بيانات المشروع المحفوظة تالفة ولا يمكن تحليلها.", "Saved project data is malformed and could not be parsed."],
      "invalid-registry": ["قائمة ملفات المتعلمين غير صالحة.", "The learner profile registry is invalid."],
      "invalid-record": ["سجل بيانات المشروع غير صالح.", "The saved project record is invalid."],
      "unknown-profile": ["ملف المتعلم النشط غير موجود في القائمة المحفوظة.", "The active learner profile is not in the saved registry."]
    };
    return value
      ? this.appearance.text(messages[value][0], messages[value][1])
      : this.appearance.text("تعذر قراءة بيانات المشروع المحفوظة.", "Saved project data could not be read.");
  }

  private selectedPartsWithCode(): LearnerGrowthProjectPart[] {
    const ids = this.selectedIds();
    return (this.growth()?.projectParts ?? []).filter(part => ids.has(part.id) && !!part.code?.trim());
  }

  private tabForCourse(course: LearnerGrowthProjectPart["course"]): WorkspaceTab {
    if (course === "css") return "css";
    if (course === "js") return "js";
    if (course === "database") return "sql";
    return "html";
  }

  private activeTabHasContent(): boolean {
    return !!this.activeCode().trim();
  }

  private commentHeader(tab: WorkspaceTab, label: string): string {
    const safe = label.replace(/[\r\n]+/g, " ").trim();
    if (tab === "html") return `<!-- ${safe.replace(/--/g, "- -")} -->`;
    if (tab === "sql") return `-- ${safe}`;
    return `/* ${safe.replace(/\*\//g, "* /")} */`;
  }

  private buildStandaloneHtml(linkedAssets: boolean): string {
    const lang = this.appearance.locale() === "en" ? "en" : "ar";
    const dir = lang === "en" ? "ltr" : "rtl";
    const title = this.escapeHtml(this.growth()?.projectData.pageSection.title || "Learn Step Project");
    const safeCss = this.mergedCss().replace(/<\/style/gi, "<\\/style");
    const safeJs = this.mergedJs().replace(/<\/script/gi, "<\\/script");
    const headAssets = linkedAssets
      ? `<link rel="stylesheet" href="styles.css">`
      : `<style>\nbody{font-family:system-ui,sans-serif;margin:0;padding:16px;background:#ffffff;color:#142537;line-height:1.6}\n${safeCss}\n</style>`;
    const bodyScripts = linkedAssets
      ? `<script src="app.js" defer></script>`
      : safeJs.trim()
        ? `<script>\n${safeJs}\n</script>`
        : "";
    const csp = linkedAssets
      ? ""
      : `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:;">`;
    const bodyContent = this.mergedHtml().trim()
      ? this.mergedHtml()
      : `<p>${lang === "en" ? "No HTML blocks merged yet." : "لم تُدمج لبنات HTML بعد."}</p>`;

    return [
      "<!doctype html>",
      `<html lang="${lang}" dir="${dir}">`,
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      csp,
      `<title>${title}</title>`,
      headAssets,
      "</head>",
      "<body>",
      bodyContent,
      bodyScripts,
      "</body>",
      "</html>"
    ].filter(Boolean).join("\n");
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}
