import { Injectable, signal } from "@angular/core";

interface Question {
  title: string;
  description: string;
  action: string;
}

@Injectable({providedIn:"root"})
export class ConfirmationService {
  private readonly question = signal<Question | null>(null);
  readonly pending = this.question.asReadonly();
  private resolve?: (answer: boolean) => void;

  ask(title: string, description: string, action: string): Promise<boolean> {
    if (this.pending()) return Promise.resolve(false);
    return new Promise(resolve => {
      this.resolve = resolve;
      this.question.set({title, description, action});
    });
  }

  answer(confirmed: boolean) {
    const resolve = this.resolve;
    this.resolve = undefined;
    this.question.set(null);
    resolve?.(confirmed);
  }
}
