import { describe, expect, it } from "vitest";
import { compareWeb, experimentValid, webTasks } from "./web-check";

describe("Web lesson checks",()=>{
  const target='<h1 id="question">Hello</h1>';
  const check=(source:string)=>compareWeb("html",source,"<h1>Hello</h1>",target);
  it("accepts a class beside the required id and reordered attributes",()=>{
    expect(check("<h1 class='question' id='question'>Hello</h1>").ok).toBe(true);
  });
  it("does not replace a required id with a class or ignore unsafe additions",()=>{
    for(const value of ['class="question"','id="question" id="bad"','id="question" onclick="x()"']) {
      expect(check("<h1 "+value+">Hello</h1>").ok).toBe(false);
    }
  });
  it("diagnoses the mismatch on the actual input line",()=>{
    const error=compareWeb("html","<main>\n<h1 id='wrong'>Hello</h1>\n</main>","", "<main>\n"+target+"\n</main>");
    expect(error).toMatchObject({ok:false,line:2,found:"id=wrong",expected:"id=question"});
  });
  it("checks authored comments and changed string content",()=>{
    expect(compareWeb("html","<!-- wrong -->","<!-- before -->","<!-- after -->",true).ok).toBe(false);
    expect(compareWeb("js","console.log('two words')","","console.log(\"twowords\");").ok).toBe(false);
    expect(compareWeb("js","console.log('two words')","","console.log(\"two words\");").ok).toBe(true);
  });
  it("accepts CSS formatting and rejects the wrong selector",()=>{
    expect(compareWeb("css","h1{color:red}","","h1 {color: red;}").ok).toBe(true);
    expect(compareWeb("css","h2{color:red}","","h1 {color: red;}").ok).toBe(false);
  });
  it("keeps the declaration intact when changing the output expression",()=>{
    const tasks=webTasks({id:"js-91-js-errors",title:"test",code:"const total = 7; console.log(total);",
      steps:[{id:"1",title:"title",objective:"task",instruction:"change",from:"total",to:"total + 1"}]});
    expect(tasks[0]?.target).toBe("const total = 7; console.log(total + 1);");
  });
  it("rejects whitespace-only changes, broken expressions and unchanged attempts",()=>{
    expect(experimentValid("js","const a = 1;","const a=1;","")).toBe(false);
    expect(experimentValid("js","const a = ;","const a=1;","")).toBe(false);
    expect(compareWeb("js","a\nb","a\nb","a\nc")).toMatchObject({kind:"unchanged",line:2});
    expect(experimentValid("js","const a=1;","const a=1; alert(a);","")).toBe(false);
    expect(experimentValid("css","p{}","p{color:red}","")).toBe(false);
    expect(experimentValid("html","<p></p>","<p>Book</p>","")).toBe(false);
    expect(experimentValid("js","const a=2;","const a=1;","")).toBe(true);
  });
});

describe("Significant tokens",()=>{
  it("compares dimensions, not only units",()=>{
    expect(compareWeb("css",".card{ width:2px; }",".card {width:2px}",".card {width:5px}").ok).toBe(false);
  });
  it("requires the content inside escaped strings and authored comments",()=>{
    expect(compareWeb("js",String.raw`const s="{\"id\":1}"`,"",String.raw`const s="{\"id\":2}"`).ok).toBe(false);
    expect(compareWeb("css","/* old */ h1{}","","/* new */ h1{}",true).ok).toBe(false);
    expect(compareWeb("css","/* learner note */ h1{}","","h1{}").ok).toBe(true);
    expect(compareWeb("css","/* learner note */ h1{}","","h1{}",true).ok).toBe(false);
  });
  it("requires the requested XHTML closing slash",()=>{
    expect(compareWeb("html","<img alt='a'>","","<img alt='a' />").ok).toBe(false);
  });
});
