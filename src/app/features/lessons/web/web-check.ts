import { parser as html } from "@lezer/html";
import { parser as css } from "@lezer/css";
import { parser as js } from "@lezer/javascript";
import { isSafeExtraHtmlAttribute, matchesHtmlAttribute } from "./html-answer-check.ts";
import type { CourseLesson } from "../../../shared/models/curriculum";

export interface Comparison {
  ok: boolean;
  kind: "unchanged" | "syntax" | "output" | "empty" | "limit";
  line: number;
  found: string;
  expected: string;
}
interface Token {
  value: string;
  at: number;
  attrs?: Map<string,string>;
}

export function webTasks(lesson: CourseLesson) {
  let code = lesson.code ?? "";
  return lesson.steps.map(step => {
    const before = code;
    if (!step.from || !step.to || step.from === step.to || !before.includes(step.from)) return null;
    // Some source fragments also occur inside selectors, declarations or comments.
    const last = ["js-91-js-errors","js-95-js-mistakes","js-64-js-array-search","js-02-js-where-to","css-03-selectors"].includes(lesson.id);
    const at = last ? before.lastIndexOf(step.from) : before.indexOf(step.from);
    code = before.slice(0,at) + step.to + before.slice(at+step.from.length);
    return { before, target:code, step };
  });
}

function tokens(language:string, source:string, keepComments=true) {
  const parser = language === "html" ? html : language === "css" ? css : js;
  const result: Token[] = [];
  let error: number | undefined;
  parser.parse(source).iterate({
    enter(ref) {
      const {name,from,to} = ref;
      if (ref.type.isError) error ??= from;
      if (name.includes("Comment")) {
        if (keepComments) result.push({value:source.slice(from,to),at:from});
        return false;
      }
      if (language === "html" && (name === "OpenTag" || name === "SelfClosingTag")) {
        const node = ref.node;
        const tag = node.getChild("TagName");
        if (!tag) { error ??= from; return false; }
        const attrs = new Map<string,string>();
        for (const attr of node.getChildren("Attribute")) {
          const key = attr.getChild("AttributeName");
          if (!key) { error ??= attr.from; continue; }
          const k = source.slice(key.from,key.to).toLowerCase();
          if (attrs.has(k)) error ??= attr.from;
          const raw = source.slice(key.to,attr.to).trim().replace(/^=\s*/,"");
          attrs.set(k,raw.replace(/^(['"])([\s\S]*)\1$/,"$2"));
        }
        // Keep parser errors inside a tag visible even though its children are grouped.
        node.toTree().iterate({enter(child) { if (child.type.isError) error ??= from + child.from; }});
        const closing = /\/\s*>$/.test(source.slice(from,to)) ? "/>" : ">";
        result.push({value:"<"+source.slice(tag.from,tag.to).toLowerCase()+closing,attrs,at:from});
        return false;
      }
      // Numeric dimensions contain a Unit child and escaped strings have Escape children.
      // Preserve the full literal so the magnitude and unescaped text remain significant.
      if (ref.node.firstChild && name!=="NumberLiteral" && name!=="String" && name!=="TemplateString") return true;
      let value = source.slice(from,to);
      if (language === "html" && name === "TagName") value = value.toLowerCase();
      if (name === "Text" && !value.trim() && /\n/.test(value)) return true;
      if (name === "String" && /^['"]/.test(value)) value = '"' + value.slice(1,-1) + '"';
      if (value === ";" && (language==="css" && /^\s*}/.test(source.slice(to)) ||
          language==="js" && !source.slice(to).trim())) return true;
      if (value) result.push({value,at:from});
      return false;
    }
  });
  return {result,error};
}

function mismatch(actual:Token|undefined, target:Token|undefined): [string,string] | null {
  if (!actual || !target || actual.value !== target.value) return [actual?.value ?? "",target?.value ?? ""];
  if (target.attrs && actual.attrs) {
    for (const [key,value] of target.attrs) {
      const got = actual.attrs.get(key);
      if (got === undefined || !matchesHtmlAttribute(key,got,value)) return [got === undefined ? "" : key+"="+got,key+"="+value];
    }
    for (const key of actual.attrs.keys()) {
      if (!target.attrs.has(key) && !isSafeExtraHtmlAttribute(key)) return [key,""];
    }
  }
  return null;
}

export function compareWeb(language:string, code:string, before:string, target:string, preserveComments = false): Comparison {
  const response = (ok:boolean,kind:Comparison["kind"],at:number,found="",expected=""):Comparison =>
    ({ok,kind,line:code.slice(0,at).split("\n").length,found:found.slice(0,80),expected:expected.slice(0,80)});
  if (code.length>30000) return response(false,"limit",0);
  if (!code.trim()) return response(false,"empty",0);
  if (code.trim() === before.trim()) return response(false,"unchanged",firstChange(before,target));
  if (code === target) return response(true,"output",0);
  const actual = tokens(language,code,preserveComments);
  if (actual.error !== undefined) return response(false,"syntax",actual.error,code.slice(actual.error,actual.error+24));
  const wanted = tokens(language,target,preserveComments);
  for (let i=0;i<Math.max(actual.result.length,wanted.result.length);i++) {
    const diff = mismatch(actual.result[i],wanted.result[i]);
    if (diff) return response(false,"output",actual.result[i]?.at ?? code.length,...diff);
  }
  return response(true,"output",0);
}

function firstChange(left:string,right:string) {
  let at=0;
  while (at<left.length && left[at]===right[at]) at++;
  return at;
}

export function experimentValid(language:string, code:string, before:string, base:string) {
  if (!code.trim() || code.length>30000) return false;
  const parsed=tokens(language,code,false);
  if (parsed.error !== undefined || !parsed.result.length) return false;
  const signature = (items:Token[]) => JSON.stringify(items.map(t=>[t.value,t.attrs && [...t.attrs].sort()]));
  // Removing content alone is not a new experiment. Require at least one
  // changed or inserted token, including HTML attributes.
  const original=tokens(language,before,false).result;
  let cursor=0;
  const onlyRemoved=parsed.result.every(token=>{
    const value=signature([token]);
    while(cursor<original.length) if(signature([original[cursor++]])===value) return true;
    return false;
  });
  if (onlyRemoved) return false;
  const changed=signature(parsed.result);
  return [before,base].every(source=>signature(tokens(language,source,false).result)!==changed);
}
