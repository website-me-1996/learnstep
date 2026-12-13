export function answerIssue(content:string,lesson:{id?:string;file?:string;code?:string;expected?:string}):
  {kind:"syntax"|"incomplete";line?:number;field?:string}|null;
