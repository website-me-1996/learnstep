import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, inject, input, signal } from "@angular/core";
import { basicSetup, EditorView } from "codemirror";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { LearnerStorageService } from "../../../core/services/learner-storage.service";
import { LearnerActivityService } from "../../../core/services/learner-activity.service";
import { CourseLesson } from "../../../shared/models/curriculum";
import { previewDocument } from "./web-preview";

@Component({
  selector:"learnstep-web-editor",
  templateUrl:"./web-editor.component.html",
  styleUrl:"./web-editor.component.css"
})
export class WebEditorComponent implements AfterViewInit, OnDestroy {
  @ViewChild("host") host!: ElementRef<HTMLElement>;
  @ViewChild("preview") frame!: ElementRef<HTMLIFrameElement>;
  readonly a = inject(AppearancePreferencesService);
  private readonly reader = inject(LearnerStorageService);
  private readonly activities = inject(LearnerActivityService);
  readonly lesson = input.required<CourseLesson>();
  readonly track = input.required<string>();
  readonly feedback = signal("");
  readonly blocked = signal(false);
  readonly saving = signal(false);
  readonly visible = signal(false);
  private editor!: EditorView;
  private learner = "";
  private previous?: string;

  ngAfterViewInit() {
    const active = this.reader.activeProfile();
    const id = this.lesson().legacyId;
    if (active.ok && id && id.startsWith(this.track()+":")) {
      this.learner = active.value.profile.id;
      const stored = this.reader.read("growth",this.learner);
      if (stored.ok && (stored.value === null || (typeof stored.value === "object" && !Array.isArray(stored.value)))) {
        const raw = (stored.value ?? {}) as Record<string,unknown>;
        const drafts = raw["drafts"] as Record<string,unknown> | undefined;
        const draft = drafts?.[id];
        const base = (raw["baseCodes"] as Record<string,unknown> | undefined)?.[id];
        if (typeof draft === "string") this.previous = draft;
        if ((base !== undefined && base !== this.lesson().code) || (draft !== undefined && typeof draft !== "string")) this.blocked.set(true);
      } else this.blocked.set(true);
    } else this.blocked.set(true);

    this.editor = new EditorView({
      parent:this.host.nativeElement,
      doc:this.previous ?? this.lesson().code ?? "",
      extensions:[basicSetup, EditorView.lineWrapping, this.track()==="html" ? html() : this.track()==="css" ? css() : javascript(),
        EditorView.contentAttributes.of({ "aria-label":this.a.text("محرر الكود","Code editor"),dir:"ltr" }),
        EditorView.theme({"&":{maxHeight:"26rem"}, ".cm-scroller":{overflow:"auto"}}),
        EditorView.updateListener.of(update => { if (update.docChanged) this.feedback.set(this.a.text("تغييرات غير محفوظة","Unsaved changes")); })]
    });
  }

  run() {
    const code = this.editor.state.doc.toString();
    if (code.length > 30000) { this.feedback.set(this.a.text("الحد ٣٠ ألف حرف","Limit: 30,000 characters")); return; }
    // The static sandbox never grants same-origin privileges. Only the JS frame permits scripts.
    this.frame.nativeElement.srcdoc = previewDocument(this.track(),code,this.a.locale()==="en");
    this.visible.set(true);
  }

  async save() {
    if (this.blocked() || this.saving()) return;
    const code = this.editor.state.doc.toString();
    this.saving.set(true);
    const result = await this.activities.saveDraft(this.learner,this.lesson().legacyId!,this.lesson().code ?? "",this.previous,code);
    this.saving.set(false);
    if (result === "saved") {
      this.previous = code;
      if (this.editor.state.doc.toString() === code) this.feedback.set(this.a.text("تم حفظ المسودة على الجهاز","Draft saved locally"));
    } else this.feedback.set(this.a.text("تعذّر الحفظ. انسخ تعديلاتك وراجع الملف والتخزين.","Save failed. Copy your edits and check profile and storage."));
  }
  ngOnDestroy() { this.editor?.destroy(); }
}
