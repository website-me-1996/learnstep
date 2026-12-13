import { Directive, ElementRef, inject, input } from "@angular/core";

// Compare against the last successful save, including fields in collapsed details.
@Directive({selector:"input[savedValue],textarea[savedValue]"})
export class SavedFieldDirective {
  readonly savedValue = input.required<string>();
  private readonly element = inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef);

  changed() {
    return this.element.nativeElement.value !== this.savedValue().replace(/\r\n?/g, "\n");
  }
}
