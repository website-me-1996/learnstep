import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {answerIssue} from "../angular-answer.js";

const {lessons}=JSON.parse(readFileSync(new URL("../angular-lessons.json",import.meta.url)));
const movie=lessons.find(l=>l.id==="ng-ts-03");
test("a Movie must have its actual fields, not a declaration prefix",()=>{
  for(const answer of [movie.expected,movie.expected+"}",movie.code.replace("price: number;",""),
    movie.code.replace("price: number","price: string"),"// "+movie.expected,
    "const text = '"+movie.expected+"';",movie.code+"\nconst invalid = ;"]){
    assert.ok(answerIssue(answer,movie),answer);
  }
  assert.equal(answerIssue(movie.code.replace("price: number;","").replace("{","{ price : number;"),movie),null);
});
test("incomplete methods, classes, enums and Angular templates fail",()=>{
  for(const id of ["ng-http-get","ng-ts-05","ng-ts-06","ng-ts-08","ng-classic-04","cinema-success-alert"]){
    const lesson=lessons.find(l=>l.id===id);
    assert.ok(answerIssue(lesson.expected,lesson),id);
    assert.equal(answerIssue(lesson.code,lesson),null,id);
  }
});
test("all file lessons accept contextual reference code",()=>{
  for(const l of lessons.filter(l=>l.file))assert.equal(answerIssue(l.code,l),null,l.id);
});
