import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable, map, throwError } from "rxjs";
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

  loadCatalog(): Observable<readonly CourseCatalogEntry[]> {
    return this.http.get<unknown>("/assets/course-catalog.json").pipe(map(parseCourseCatalog));
  }

  loadCourse(track: string): Observable<CourseDocument> {
    if (!isCourseTrack(track)) return throwError(() => new Error("Unknown course track."));
    return this.http.get<unknown>(`/curriculum/${track}-lessons.json`).pipe(
      map(data => parseCourseDocument(data, track))
    );
  }
}
