declare module "*reward-identity.js" {
  export function canonicalLessonId(track:string,id:string):string;
  export function canonicalStar(value:unknown):string|null;
  export function distinctStars(values:unknown):string[];
}
