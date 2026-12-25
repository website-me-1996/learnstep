import { AfterViewInit, Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from "@angular/core";
import { Router } from "@angular/router";
import { AppearancePreferencesService } from "../core/services/appearance-preferences.service";

type SearchKind = "all" | "lesson" | "exercise";

interface SearchEntry {
  kind: "lesson" | "exercise";
  id: string;
  track: string;
  trackLabel: string;
  title: string;
  titleEn?: string;
  subtitle: string;
  badge: string;
  route: readonly string[];
  corpus: string;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
    .trim();
}

const TRACK_LABELS: Readonly<Record<string, string>> = {
  html: "HTML",
  css: "CSS",
  js: "JavaScript",
  database: "SQL",
  angular: "Angular",
  csharp: "C#",
  web: "Web",
  sql: "SQL",
  combined: "C# + SQL"
};

@Component({
  selector: "learnstep-global-search-dialog",
  template: `
    <dialog
      #dialogEl
      class="gs-dialog"
      [attr.dir]="a.locale() === 'en' ? 'ltr' : 'rtl'"
      [attr.aria-label]="a.text('بحث شامل في الدروس والتمارين', 'Search all lessons and exercises')"
      (cancel)="close()"
      (click)="onBackdropClick($event)">
      <div class="gs-panel">
        <div class="gs-head">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input
            #inputEl
            type="search"
            class="gs-input"
            dir="auto"
            maxlength="120"
            [value]="query()"
            (input)="onInput($event)"
            (keydown)="onKeydown($event)"
            [placeholder]="a.text('ابحث في كل الدروس والتمارين…', 'Search all lessons and exercises…')"
            [attr.aria-label]="a.text('كلمة البحث', 'Search query')" />
          <button type="button" class="gs-close" (click)="close()" [attr.aria-label]="a.text('إغلاق البحث', 'Close search')">✕</button>
        </div>

        <div class="gs-tabs" role="group" [attr.aria-label]="a.text('نطاق البحث', 'Search scope')">
          <button type="button" [class.active]="scope() === 'all'" (click)="setScope('all')">
            {{ a.text('الكل', 'All') }}
          </button>
          <button type="button" [class.active]="scope() === 'lesson'" (click)="setScope('lesson')">
            {{ a.text('الدروس', 'Lessons') }}
          </button>
          <button type="button" [class.active]="scope() === 'exercise'" (click)="setScope('exercise')">
            {{ a.text('التمارين', 'Exercises') }}
          </button>
        </div>

        <div class="gs-body" role="listbox" [attr.aria-label]="a.text('نتائج البحث', 'Search results')">
          @if (loading()) {
            <p class="gs-status">{{ a.text('جارٍ تحميل فهرس الدروس والتمارين…', 'Loading search index…') }}</p>
          } @else if (loadError()) {
            <p class="gs-status">{{ a.text('تعذّر تحميل فهرس البحث.', 'Could not load search index.') }}</p>
          } @else {
            @for (item of matches(); track item.kind + ':' + item.track + ':' + item.id; let i = $index) {
              <button
                type="button"
                class="gs-item"
                role="option"
                [attr.aria-selected]="i === activeIndex()"
                [class.selected]="i === activeIndex()"
                (mouseenter)="activeIndex.set(i)"
                (click)="select(item)">
                <span class="gs-item-main">
                  <strong dir="auto">{{ a.locale() === 'en' && item.titleEn ? item.titleEn : item.title }}</strong>
                  <small dir="auto">{{ item.subtitle }}</small>
                </span>
                <span class="gs-item-meta">
                  <span class="gs-badge" [class.exercise]="item.kind === 'exercise'">{{ item.badge }}</span>
                  <span class="gs-track" dir="ltr">{{ item.trackLabel }}</span>
                </span>
              </button>
            } @empty {
              <p class="gs-status">{{ a.text('لا توجد نتائج مطابقة. جرّب كلمة أخرى.', 'No matching results. Try another term.') }}</p>
            }
          }
        </div>
        <footer class="gs-foot">
          <span><kbd>↑↓</kbd> {{ a.text('للتنقل', 'navigate') }}</span>
          <span><kbd>Enter</kbd> {{ a.text('للفتح', 'open') }}</span>
          <span><kbd>Esc</kbd> {{ a.text('للإغلاق', 'close') }}</span>
        </footer>
      </div>
    </dialog>
  `,
  styles: [`
    .gs-dialog {
      box-sizing: border-box;
      width: min(42rem, 94vw);
      max-height: 82dvh;
      margin: 8vh auto auto;
      padding: 0;
      border: 1px solid var(--app-line);
      border-radius: 18px;
      background: var(--app-surface);
      color: var(--app-ink);
      box-shadow: 0 24px 64px rgba(0, 0, 0, .38);
      overflow: hidden;
    }
    .gs-dialog::backdrop {
      background: rgba(6, 16, 22, .62);
      backdrop-filter: blur(3px);
    }
    .gs-panel { display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto; max-height: 82dvh; }
    .gs-head { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--app-line); color: var(--app-muted); }
    .gs-input { flex: 1; min-width: 0; min-height: 44px; padding: 6px 8px; border: 0; background: transparent; color: var(--app-ink); font: inherit; font-size: 1rem; outline: none; }
    .gs-close { min-width: 40px; min-height: 40px; border: 1px solid var(--app-line); border-radius: 10px; background: var(--app-raised); color: var(--app-ink); cursor: pointer; font: inherit; }
    .gs-close:hover { background: var(--app-soft); color: var(--app-accent); }
    .gs-tabs { display: flex; gap: 6px; padding: 8px 14px; border-bottom: 1px solid var(--app-line); background: var(--app-raised); }
    .gs-tabs button { min-height: 36px; padding: 4px 12px; border: 1px solid var(--app-line); border-radius: 999px; background: var(--app-surface); color: var(--app-ink); font: inherit; font-size: .84rem; font-weight: 650; cursor: pointer; }
    .gs-tabs button.active { background: var(--app-accent); border-color: var(--app-accent); color: var(--app-surface); }
    .gs-body { overflow: auto; padding: 8px; display: grid; gap: 4px; align-content: start; min-height: 140px; }
    .gs-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 52px; padding: 10px 12px; border: 1px solid transparent; border-radius: 12px; background: transparent; color: var(--app-ink); text-align: start; font: inherit; cursor: pointer; }
    .gs-item.selected, .gs-item:hover { background: var(--app-soft); border-color: color-mix(in srgb, var(--app-accent) 32%, var(--app-line)); }
    .gs-item-main { display: grid; gap: 2px; min-width: 0; }
    .gs-item-main strong { font-size: .92rem; overflow-wrap: anywhere; }
    .gs-item-main small { font-size: .78rem; color: var(--app-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .gs-item-meta { display: inline-flex; align-items: center; gap: 6px; flex: none; }
    .gs-badge { padding: 2px 8px; border-radius: 999px; background: var(--app-raised); color: var(--app-accent); font-size: .74rem; font-weight: 700; }
    .gs-badge.exercise { color: var(--app-green); }
    .gs-track { font-size: .74rem; font-weight: 700; color: var(--app-muted); }
    .gs-status { margin: 20px 12px; text-align: center; color: var(--app-muted); }
    .gs-foot { display: flex; flex-wrap: wrap; gap: 12px; padding: 8px 14px; border-top: 1px solid var(--app-line); background: var(--app-raised); font-size: .76rem; color: var(--app-muted); }
    kbd { padding: 1px 6px; border: 1px solid var(--app-line); border-radius: 6px; background: var(--app-surface); color: var(--app-ink); font-family: ui-monospace, monospace; font-size: .74rem; }
  `]
})
export class GlobalSearchDialogComponent implements AfterViewInit, OnDestroy {
  readonly a = inject(AppearancePreferencesService);
  private readonly router = inject(Router);
  private readonly dialogEl = viewChild.required<ElementRef<HTMLDialogElement>>("dialogEl");
  private readonly inputEl = viewChild<ElementRef<HTMLInputElement>>("inputEl");

  readonly query = signal("");
  readonly scope = signal<SearchKind>("all");
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly activeIndex = signal(0);
  private readonly entries = signal<readonly SearchEntry[]>([]);
  private loaded = false;
  private opener: Element | null = null;

  readonly matches = computed<readonly SearchEntry[]>(() => {
    const mode = this.scope();
    const list = this.entries().filter(e => mode === "all" || e.kind === mode);
    const terms = normalize(this.query()).split(/\s+/).filter(Boolean);
    if (!terms.length) return list.slice(0, 24);
    const scored: { entry: SearchEntry; score: number }[] = [];
    for (const entry of list) {
      if (!terms.every(t => entry.corpus.includes(t))) continue;
      const titleNorm = normalize(entry.title + " " + (entry.titleEn ?? ""));
      const score = terms.reduce((s, t) => s + (titleNorm.includes(t) ? 3 : 1), 0);
      scored.push({ entry, score });
    }
    scored.sort((x, y) => y.score - x.score);
    return scored.slice(0, 30).map(s => s.entry);
  });

  ngAfterViewInit(): void {
    this.open();
  }

  open(): void {
    const dialog = this.dialogEl().nativeElement;
    if (!dialog.open) {
      this.opener = document.activeElement;
      this.activeIndex.set(0);
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    queueMicrotask(() => this.inputEl()?.nativeElement.focus());
    if (!this.loaded && !this.loading()) {
      void this.loadIndex();
    }
  }

  close(): void {
    const dialog = this.dialogEl().nativeElement;
    if (dialog.open) dialog.close();
    if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus();
  }

  isOpen(): boolean {
    return this.dialogEl().nativeElement.open;
  }

  private async loadIndex(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const [lessonMod, practiceMod] = await Promise.all([
        import("../features/lessons/intelligence-catalog"),
        import("../features/practice/engine/practice-catalog")
      ]);
      const lessonBadge = this.a.text("درس", "Lesson");
      const exerciseBadge = this.a.text("تمرين", "Exercise");
      const lessonEntries: SearchEntry[] = lessonMod.catalog.map(item => {
        const trackLabel = TRACK_LABELS[item.track] ?? item.track;
        const subtitle = item.skill || item.concept || "";
        return {
          kind: "lesson",
          id: item.id,
          track: item.track,
          trackLabel,
          title: item.title,
          subtitle,
          badge: lessonBadge,
          route: ["/learning-paths", item.track, item.id],
          corpus: normalize([item.id, item.track, trackLabel, item.title, item.skill ?? "", item.concept ?? ""].join(" "))
        };
      });
      const practiceEntries: SearchEntry[] = practiceMod.practiceLabs.map(lab => {
        const trackLabel = TRACK_LABELS[lab.track] ?? lab.track;
        const topic = practiceMod.practiceTopics[lab.topic];
        const level = practiceMod.practiceLevels[lab.level];
        const titleAr = lab.title[0];
        const titleEn = lab.title[1];
        const goal = this.a.locale() === "en" ? lab.goal[1] : lab.goal[0];
        return {
          kind: "exercise",
          id: lab.id,
          track: lab.track,
          trackLabel,
          title: titleAr,
          titleEn,
          subtitle: goal,
          badge: exerciseBadge,
          route: lab.href ? ["/build-page"] : ["/practice", lab.track, lab.id],
          corpus: normalize([
            lab.id,
            lab.track,
            trackLabel,
            titleAr,
            titleEn,
            lab.goal[0],
            lab.goal[1],
            topic?.[0] ?? "",
            topic?.[1] ?? "",
            level?.[0] ?? "",
            level?.[1] ?? ""
          ].join(" "))
        };
      });
      this.entries.set([...lessonEntries, ...practiceEntries]);
      this.loaded = true;
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  onInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.query.set(val);
    this.activeIndex.set(0);
  }

  setScope(kind: SearchKind): void {
    this.scope.set(kind);
    this.activeIndex.set(0);
    this.inputEl()?.nativeElement.focus();
  }

  onKeydown(event: KeyboardEvent): void {
    const list = this.matches();
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (list.length) this.activeIndex.update(i => (i + 1) % list.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (list.length) this.activeIndex.update(i => (i - 1 + list.length) % list.length);
    } else if (event.key === "Enter") {
      const target = list[this.activeIndex()];
      if (target) {
        event.preventDefault();
        this.select(target);
      }
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialogEl().nativeElement) this.close();
  }

  select(item: SearchEntry): void {
    this.close();
    void this.router.navigate(item.route);
  }

  ngOnDestroy(): void {
    const dialog = this.dialogEl().nativeElement;
    if (dialog.open) dialog.close();
  }
}
