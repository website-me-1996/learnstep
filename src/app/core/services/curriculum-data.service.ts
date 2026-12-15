import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable, map, throwError, shareReplay } from "rxjs";
import { parseCompletionIndex } from "../../shared/models/completion-index";
import {
  CourseDocument,
  CourseCatalogEntry,
  isCourseTrack,
  parseCourseCatalog,
  parseCourseDocument
} from "../../shared/models/curriculum";

@Injectable({ providedIn: "root" })
export class CurriculumDataService {
  private readonly http = inject(HttpClient);

  // Keep at most one validated track between its list and reader. RxJS resets
  // on errors and cancels an unfinished request when its last subscriber leaves.
  private current?: {track: string; request: Observable<CourseDocument>};

  // Small immutable release metadata stays cached for this SPA session. Errors can retry.
  private readonly catalog=this.http.get<unknown>("/assets/course-catalog.json").pipe(map(parseCourseCatalog),shareReplay({bufferSize:1,refCount:false}));
  private readonly completion=this.http.get<unknown>("/assets/completion-index.json").pipe(map(parseCompletionIndex),shareReplay({bufferSize:1,refCount:false}));
  loadCatalog(): Observable<readonly CourseCatalogEntry[]> {return this.catalog;}
  loadCompletionIndex(){return this.completion;}

  loadCourse(track: string): Observable<CourseDocument> {
    if (!isCourseTrack(track)) return throwError(() => new Error("Unknown course track."));
    if (this.current?.track === track) return this.current.request;
    const request = this.http.get<unknown>(`/curriculum/${track}-lessons.json`).pipe(
      map(data => parseCourseDocument(data, track)),
      shareReplay({bufferSize: 1, refCount: true})
    );
    this.current = {track, request};
    return request;
  }
}
