import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable, catchError, map, of, shareReplay, tap } from "rxjs";
import { AppearancePreferencesService } from "./appearance-preferences.service";
import { CourseTrack, isCourseTrack } from "../../shared/models/curriculum";
import { lessonLocaleKey } from "../../shared/utils/curriculum-locale";

interface LocalePack {
  version: 1;
  strings: Readonly<Record<string, string>>;
}

export function parseLocalePack(value: unknown): LocalePack {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid English curriculum pack.");
  }
  const pack = value as Record<string, unknown>;
  if (pack["version"] !== 1 || pack["strings"] === null ||
      typeof pack["strings"] !== "object" || Array.isArray(pack["strings"])) {
    throw new Error("Invalid English curriculum pack.");
  }
  const strings: Record<string, string> = {};
  for (const [key, translation] of Object.entries(pack["strings"])) {
    if (typeof translation !== "string") throw new Error("Invalid English curriculum translation.");
    strings[key] = translation;
  }
  return { version: 1, strings };
}

@Injectable({ providedIn: "root" })
export class CurriculumLocaleService {
  private readonly http = inject(HttpClient);
  private readonly appearance = inject(AppearancePreferencesService);
  private readonly packs = new Map<CourseTrack, LocalePack>();
  private readonly pending = new Map<CourseTrack, Observable<boolean>>();

  load(track: string): Observable<boolean> {
    if (!isCourseTrack(track)) return of(false);
    if (this.appearance.locale() !== "en") return of(true);
    if (this.packs.has(track)) return of(true);
    const cached = this.pending.get(track);
    if (cached) return cached;

    const request = this.http.get<unknown>(`/i18n/en/${track}.json`).pipe(
      map(parseLocalePack),
      tap(pack => this.packs.set(track, pack)),
      map(() => true),
      catchError(() => of(false)),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    this.pending.set(track, request);
    request.subscribe(() => this.pending.delete(track));
    return request;
  }

  translate(track: string, source: string): string {
    if (this.appearance.locale() !== "en" || !isCourseTrack(track)) return source;
    const translation = this.packs.get(track)?.strings[lessonLocaleKey(source)];
    return typeof translation === "string" && translation.trim() !== source.trim() ? translation : source;
  }

  direction(track: string, source: string): "ltr" | "rtl" {
    return this.translate(track, source) === source ? "rtl" : "ltr";
  }
}
