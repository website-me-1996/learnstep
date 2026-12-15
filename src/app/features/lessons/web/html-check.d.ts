declare module "*html-answer-check.js" {
  export function htmlSyntaxError(source:string):[string,string]|undefined;
  export function isSafeExtraHtmlAttribute(name: string): boolean;
  export function matchesHtmlAttribute(name: string, actual: string, expected: string): boolean;
}
