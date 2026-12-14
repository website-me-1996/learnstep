import { AfterViewInit, Component, ElementRef, inject, OnDestroy, viewChild } from "@angular/core";
import { AppearancePreferencesService } from "../core/services/appearance-preferences.service";
import { ConfirmationService } from "../core/services/confirmation.service";

@Component({
  selector: "learnstep-confirmation",
  template: `
    <dialog #box aria-labelledby="confirm-title" aria-describedby="confirm-copy"
      (cancel)="$event.preventDefault(); finish(false)" (keydown.tab)="cycle($event)" (keydown.shift.tab)="cycle($event)">
      @if (service.pending(); as question) {
        <h2 id="confirm-title">{{question.title}}</h2>
        <p id="confirm-copy">{{question.description}}</p>
        <footer>
          <button class="cancel" autofocus type="button" (click)="finish(false)">{{a.text('إلغاء','Cancel')}}</button>
          <button class="confirm" type="button" (click)="finish(true)">{{question.action}}</button>
        </footer>
      }
    </dialog>
  `,
  styles: [`
    dialog {box-sizing:border-box;width:min(26rem,92vw);max-height:90dvh;padding:1.3rem;overflow:auto;
      background:var(--app-surface);color:var(--app-ink);border:1px solid var(--app-line);
      border-radius:1rem;font:inherit;line-height:1.7;overflow-wrap:anywhere}
    dialog::backdrop {background:rgba(5,17,13,.72)}
    h2 {font-size:1.2rem;margin:0}
    #confirm-copy {white-space:pre-wrap;overflow-wrap:anywhere;unicode-bidi:plaintext}
    footer {display:flex;flex-wrap:wrap;gap:.75rem}
    button {min-height:44px;padding:.5rem 1rem;border:1px solid var(--app-accent);
      border-radius:.65rem;cursor:pointer;font:inherit;background:transparent;color:var(--app-accent)}
    .cancel {background:var(--app-accent);color:var(--app-surface)}
  `]
})
export class ConfirmationComponent implements AfterViewInit, OnDestroy {
  readonly service = inject(ConfirmationService);
  readonly a = inject(AppearancePreferencesService);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>("box");
  private readonly opener = document.activeElement;

  ngAfterViewInit() {
    const dialog = this.box().nativeElement;
    if (!dialog.showModal) {
      queueMicrotask(() => this.service.answer(false));
      return;
    }
    dialog.showModal();
    dialog.querySelector("button")?.focus();
  }

  cycle(event: Event) {
    // There are exactly two actions, so Tab and Shift+Tab both switch buttons.
    event.preventDefault();
    const [cancel, confirm] = this.box().nativeElement.querySelectorAll("button");
    (document.activeElement === cancel ? confirm : cancel).focus();
  }

  finish(confirmed: boolean) {
    this.box().nativeElement.close();
    if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus();
    this.service.answer(confirmed);
  }

  ngOnDestroy() {
    this.box().nativeElement.close();
  }
}
