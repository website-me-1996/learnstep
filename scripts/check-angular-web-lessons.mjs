// Run with Node 24 in the Angular development environment.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {parser as htmlParser} from "@lezer/html";
import {parser as jsParser} from "@lezer/javascript";
import {parser as cssParser} from "@lezer/css";
function variants(track,source){
  const answers=new Set([source+"\n",source+"\n\t\n"]);
  if(track==="html"){
    htmlParser.parse(source).iterate({enter(node){
      if(node.name!=="OpenTag"&&node.name!=="SelfClosingTag")return;
      const attrs=node.node.getChildren("Attribute");
      if(attrs.length>1){
        const start=attrs[0].from,end=attrs.at(-1).to;
        answers.add(source.slice(0,start)+attrs.map(a=>source.slice(a.from,a.to)).reverse().join(" ")+source.slice(end));
      }
      for(const attr of attrs){
        const value=attr.getChild("AttributeValue");
        if(!value)continue;
        const raw=source.slice(value.from,value.to);
        if(/^"[^"'\\\r\n]*"$/.test(raw))answers.add(source.slice(0,value.from)+"'"+raw.slice(1,-1)+"'"+source.slice(value.to));
      }
    }});
  }else if(track==="js"){
    jsParser.parse(source).iterate({enter(node){
      if(node.name!=="String")return;
      const raw=source.slice(node.from,node.to);
      if(/^"[^"'\\\r\n]*"$/.test(raw))answers.add(source.slice(0,node.from)+"'"+raw.slice(1,-1)+"'"+source.slice(node.to));
      if(/^'[^"'\\\r\n]*'$/.test(raw))answers.add(source.slice(0,node.from)+'"'+raw.slice(1,-1)+'"'+source.slice(node.to));
    }});
  }else if(track==="css"){
    cssParser.parse(source).iterate({enter(node){
      if(node.name!=="Declaration")return;
      const raw=source.slice(node.from,node.to);
      const colon=raw.indexOf(":");
      if(colon>=0)answers.add(source.slice(0,node.from+colon+1)+"  "+source.slice(node.from+colon+1));
    }});
  }
  return [...answers].filter(answer=>answer!==source);
}

import { compareWeb, experimentValid, webTasks } from "../src/app/features/lessons/web/web-check.ts";

const shouldPreserveComments = (lessonId, before, target) =>
  ["html-11-comments","css-05-comments","js-06-js-comments"].includes(lessonId) ||
  /<!--|\/\*|\/\//.test(`${before}\n${target}`);

for (const track of ["html","css","js"]) {
  const {lessons} = JSON.parse(readFileSync(new URL("../"+track+"-lessons.json",import.meta.url),"utf8"));
  let count = 0, alternatives = 0;
  for (const lesson of lessons) {
    const tasks = webTasks(lesson);
    for (const task of tasks) {
      assert.ok(task, lesson.id);
      const {target,before,step}=task;
      const label=lesson.id+" "+step.id;
      const preserveComments=shouldPreserveComments(lesson.id,before,target);
      for(const alternate of variants(track,target)){
        assert.equal(compareWeb(track,alternate,before,target,preserveComments).ok,true,label+" alternative "+alternatives);
        alternatives++;
      }
      for (const candidate of [before,before+"\n",before.replace(/ /,"  "),""]) {
        assert.equal(compareWeb(track,candidate,before,target,preserveComments).ok,false,label);
      }
      count++;
    }
    const code=tasks.at(-1).target;
    const experiment=track==="html" ? code.replace("</body>","<p>Test</p></body>") :
      code+(track==="css" ? "\nh1 { color:red; }" : "\nconsole.log(10)");
    assert.ok(experimentValid(track,experiment,code,lesson.code),lesson.id);
    const {brokenCode,fixedCode}=lesson.bugRepair;
    const repairPreserveComments=shouldPreserveComments(lesson.id,brokenCode,fixedCode);
    assert.ok(compareWeb(track,fixedCode,brokenCode,fixedCode,repairPreserveComments).ok,lesson.id);
    assert.ok(!compareWeb(track,brokenCode,brokenCode,fixedCode,repairPreserveComments).ok,lesson.id);
  }
  console.log(track,lessons.length,"lessons,",count,"edits,",alternatives,"generated equivalent edits");
}
