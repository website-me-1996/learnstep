import { Component, computed, inject, input } from "@angular/core";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";

export interface BidiSegment {
  readonly text: string;
  readonly isolate: boolean;
}

const ARABIC_RE = /[\u0600-\u06FF]/;
const ARABIC_RUN_SPLIT = /([\u0600-\u06FF\u061B\u061F\u060C\u0640«»“”]+)/;
const CODE_TRIGGER_RE = /[A-Za-z@#_=<>+*%$`^~]|&&|\|\||\?\?|\?\.|=>|->|\[\]|\{\{|\}\}|!=|==|\+=|-=|\*=|\/=|\+\+|--|-\d|\d,\d|\b\d+\s+[-+]?\d+/;

function hasBalancedWrap(text: string, open: string, close: string): boolean {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === open) depth++;
    else if (ch === close) {
      if (depth === 0) return false;
      depth--;
    }
  }
  return depth === 0;
}

function splitNonArabicChunk(chunk: string): BidiSegment[] {
  if (!CODE_TRIGGER_RE.test(chunk)) {
    return [{ text: chunk, isolate: false }];
  }

  let start = 0;
  let end = chunk.length;
  let changed = true;

  while (changed && start < end) {
    changed = false;

    // Trim leading whitespace and sentence punctuation (keep leading dot only for .NET / .target / .Trim).
    while (start < end) {
      const ch = chunk[start];
      if (/\s/.test(ch) || ch === "," || ch === ":" || ch === ";" || ch === "!" || ch === "?" || ch === "·") {
        start++;
        changed = true;
        continue;
      }
      if (ch === "." && !(start + 1 < end && /[A-Za-z_]/.test(chunk[start + 1]))) {
        start++;
        changed = true;
        continue;
      }
      break;
    }

    // Trim trailing whitespace and sentence punctuation (keep trailing ; for code declarations, keep # / $ / % / > / ] / }).
    while (end > start) {
      const ch = chunk[end - 1];
      if (/\s/.test(ch) || ch === "." || ch === "," || ch === ":" || ch === "!" || ch === "?" || ch === "·") {
        end--;
        changed = true;
        continue;
      }
      break;
    }

    // Peel matching outer parentheses around a single LTR chunk, e.g. "(C#)".
    if (end - start >= 2 && chunk[start] === "(" && chunk[end - 1] === ")") {
      const inner = chunk.slice(start + 1, end - 1);
      if (hasBalancedWrap(inner, "(", ")")) {
        start++;
        end--;
        changed = true;
        continue;
      }
    }

    // Peel unbalanced leading '(' or ')' (e.g. Arabic paren wrapping an LTR token).
    if (start < end && (chunk[start] === "(" || chunk[start] === ")") && !hasBalancedWrap(chunk.slice(start, end), "(", ")")) {
      start++;
      changed = true;
      continue;
    }

    // Peel unbalanced trailing ')' or '(' (e.g. "CSS (" before an Arabic parenthetical).
    if (end > start && (chunk[end - 1] === ")" || chunk[end - 1] === "(") && !hasBalancedWrap(chunk.slice(start, end), "(", ")")) {
      end--;
      changed = true;
      continue;
    }
  }

  const core = chunk.slice(start, end);
  if (!core || !CODE_TRIGGER_RE.test(core)) {
    return [{ text: chunk, isolate: false }];
  }

  const out: BidiSegment[] = [];
  if (start > 0) out.push({ text: chunk.slice(0, start), isolate: false });
  out.push({ text: core, isolate: true });
  if (end < chunk.length) out.push({ text: chunk.slice(end), isolate: false });
  return out;
}

export function bidiSegments(text: string, rtl = false): BidiSegment[] {
  if (!text) return [];
  if (!CODE_TRIGGER_RE.test(text)) {
    return [{ text, isolate: false }];
  }
  if (!ARABIC_RE.test(text)) {
    return rtl ? splitNonArabicChunk(text) : [{ text, isolate: false }];
  }

  const rawParts = text.split(ARABIC_RUN_SPLIT);
  const result: BidiSegment[] = [];
  const push = (seg: BidiSegment) => {
    if (!seg.text) return;
    const prev = result[result.length - 1];
    if (prev && !prev.isolate && !seg.isolate) {
      result[result.length - 1] = { text: prev.text + seg.text, isolate: false };
    } else {
      result.push(seg);
    }
  };
  for (const part of rawParts) {
    if (!part) continue;
    if (ARABIC_RE.test(part) || /^[\u061B\u061F\u060C\u0640«»“”]+$/.test(part)) {
      push({ text: part, isolate: false });
    } else {
      for (const seg of splitNonArabicChunk(part)) push(seg);
    }
  }
  return result;
}

@Component({
  selector: "learnstep-bidi",
  template: `@for (seg of segments(); track $index) {@if (seg.isolate) {<bdi dir="ltr">{{ seg.text }}</bdi>} @else {{{ seg.text }}}}`,
  styles: ["bdi[dir='ltr'] { unicode-bidi: isolate; padding-inline: 0.08em; }"]
})
export class BidiTextComponent {
  private readonly a = inject(AppearancePreferencesService);
  readonly text = input<string>("");
  readonly segments = computed(() => bidiSegments(this.text(), this.a.locale() === "ar"));
}
