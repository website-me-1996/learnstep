declare module "*csharp-runtime.js" {
  export interface TraceItem {
    line:number; action:string; source:string; output:string;
    variables:Record<string,{value:unknown;type:string}>;
  }
  export interface Run { output:string; trace:TraceItem[] }
  export function runProgram(code:string,inputs:object,stdin:string):Run;
  export function checkChallenge(code:string,challenge:object,baseline:string|null,stdin:string):{
    passed:boolean; result?:Run; message?:string; error?:{line:number;code:string;message:string};
  };
}
declare module "*csharp-dotnet-client.js" {
  export class DotnetRunner {
    constructor(options:{onStatus:(text:string)=>void});
    run(code:string,input:string):Promise<{ok:boolean;output?:string;message?:string;diagnostics?:{id:string;line:number;message:string}[]}>;
    stop():void;
    dispose():void;
  }
}
