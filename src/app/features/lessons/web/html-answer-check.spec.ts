import {it,expect} from "vitest";
import {htmlSyntaxError,isSafeExtraHtmlAttribute,matchesHtmlAttribute} from "./html-answer-check";
import * as legacy from "../../../../../html-answer-check.js";
it("keeps HTML diagnostic and attribute behavior aligned with the legacy checker",()=>{
 for(const source of ["","<h1>Hello</h1>","<h1>Hello","<p id='a' id='b'>x</p>","<img src='a'>","<div><span>x</div>","<p class='a b' data-test='1'>Hi</p>","<p title='bad>hi</p>"]){
  expect(htmlSyntaxError(source)).toEqual(legacy.htmlSyntaxError(source));
 }
 for(const name of ["class","title","data-x","style","onclick","href","id","data-","DATA-X"]){
  expect(isSafeExtraHtmlAttribute(name)).toBe(legacy.isSafeExtraHtmlAttribute(name));
  for(const [actual,expected] of [["a b","b"],["b a","a b"],["a","b"],["question","question"],["question","answer"]])
   expect(matchesHtmlAttribute(name,actual,expected)).toBe(legacy.matchesHtmlAttribute(name,actual,expected));
 }
 expect(matchesHtmlAttribute("class","question extra","question")).toBe(true);
 expect(matchesHtmlAttribute("id","answer","question")).toBe(false);
 expect(isSafeExtraHtmlAttribute("onclick")).toBe(false);
});
