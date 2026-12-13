import { CourseCatalogEntry, CourseLesson } from "../../shared/models/curriculum";

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632)).trim();
}

function matches(query: string, values: string[]): boolean {
  const corpus = normalize(values.join(" "));
  return normalize(query).split(/\s+/).every(word => corpus.includes(word));
}

export function filterTracks(courses: readonly CourseCatalogEntry[], query: string) {
  return courses.filter(c => matches(query, [c.track, c.title, c.titleEn, c.description, c.descriptionEn]));
}

export function filterLessons(lessons: readonly CourseLesson[], query: string, translate: (s: string) => string) {
  return lessons.map((lesson,index) => ({ lesson, index })).filter(({lesson,index}) => {
    if (!query.trim()) return true;
    const source = [lesson.title, lesson.skill, lesson.concept, lesson.summary].filter((v): v is string => !!v);
    return matches(query, [lesson.id, String(index+1), ...source, ...source.map(translate)]);
  });
}
