import { parser } from "@lezer/javascript";
import { parser as html } from "@lezer/html";
import { parser as css } from "@lezer/css";
import type { Parser, SyntaxNode, Tree } from "@lezer/common";

export interface AnswerLesson {id?:string;file?:string;code?:string;expected?:string}
export interface AnswerIssue {kind:"incomplete"|"syntax";line?:number;field?:string}
interface Parsed {tree:Tree;source:string;error?:number}

const ts = parser.configure({dialect:"ts"});
function parse(parser:Parser, source:string):Parsed {
  const tree = parser.parse(source);
  let error:number|undefined;
  tree.iterate({enter(node) {
    if (node.type.isError) error ??= source.slice(0,node.from).split("\n").length;
  }});
  return {tree,source,error};
}

// Lezer handles decorated classes without the intervening export keyword.
// Preserve offsets, including for the first syntax diagnostic.
function typescript(code:string, reference:string):Parsed {
  const source = code.replace(/\bexport(?=\s+(?:default\s+)?class\b)/g,"      ");
  const result = parse(ts,source);
  if (!result.error) return result;
  // A lesson can ask for a class member, decorator or route object, not a whole module.
  if (!/^\s*(?:export|import)\b/.test(reference)) {
    for (const [before,after] of [
      ["class Lesson {","\n}"],["const route = ",""],["const config = {","\n}"],
      ...(/^\s*@Component/.test(reference) && !reference.includes("class ") ? [["","\nclass App {}"]] : [])
    ]) {
      const wrapped = parse(ts,before+source+after);
      if (!wrapped.error) return wrapped;
    }
  }
  return result;
}

function structure({tree,source}:Parsed):Set<string> {
  const items=new Set<string>();
  const text=(node:SyntaxNode)=>source.slice(node.from,node.to);
  tree.iterate({enter(ref){
    const n=ref.node;
    if (n.name==="MethodDeclaration") {
      const name=n.getChild("PropertyDefinition"), body=n.getChild("Block");
      if(name && body && body.getChildren("ExpressionStatement").length+body.getChildren("ReturnStatement").length>0)
        items.add(text(name)+"()");
    }
    if(n.name==="VariableDeclaration" && n.parent?.name==="ExportDeclaration" && n.getChild("Equals")){
      const variable=n.getChild("VariableDefinition");
      if(variable) items.add(text(variable)+" =");
    }
    if(n.name==="CallExpression" && n.firstChild?.name==="VariableName" && ["signal","computed","effect","provideHttpClient","inject"].includes(text(n.firstChild)))
      items.add(text(n.firstChild)+"()");
    if(n.name==="ArrayExpression" && n.getChild("ObjectExpression")) items.add("[{…}]");
  }});
  return items;
}

function declarations({tree,source}:Parsed):Map<string,Set<string>> {
  const result = new Map<string,Set<string>>();
  tree.iterate({enter(ref) {
    const node=ref.node;
    if (!["InterfaceDeclaration","ClassDeclaration","FunctionDeclaration","EnumDeclaration"].includes(node.name)) return undefined;
    const name=node.getChild("TypeDefinition") ?? node.getChild("VariableDefinition");
    if (!name) return undefined;
    const text=(n:SyntaxNode)=>source.slice(n.from,n.to);
    // Class-member examples are wrapped only for parsing. The real learner
    // class can have any name.
    if(node.name==="ClassDeclaration" && text(name)==="Lesson" && source.startsWith("class Lesson {")) return undefined;
    const key=node.name+":"+text(name);
    const fields=new Set<string>();
    const enumBody=node.getChild("EnumBody");
    for(const item of enumBody?.getChildren("PropertyName")??[]) fields.add(text(item));
    node.toTree().iterate({enter(child){
      const member=child.node;
      const prop=member.getChild("PropertyDefinition");
      if (!prop) return undefined;
      if (member.name==="MethodDeclaration" && !member.getChild("Block")) return undefined;
      const local=(n:SyntaxNode)=>text(node).slice(n.from,n.to);
      fields.add(member.name==="PropertyType" ? local(member).replace(/\s/g,"").replace(/[,;]$/,"") : local(prop));
    }});
    const body=node.getChild("Block");
    if (body?.getChild("ReturnStatement")) fields.add("return");
    if (body && !text(body).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,"").slice(1,-1).trim()) return undefined;
    result.set(key,fields);
    return false;
  }});
  return result;
}

// Preserve offsets while excluding comments and literal strings from active-code checks.
function activeSource({tree,source}:Parsed):string {
  const parts=source.split("");
  tree.iterate({enter(node){
    if (!/Comment|String|RegExp/.test(node.name)) return undefined;
    for(let i=node.from;i<node.to;i++) if(parts[i]!=="\n") parts[i]=" ";
    return false;
  }});
  return parts.join("");
}

// Called in addition to the lesson-specific matcher. Never run learner code.
export function answerIssue(content:string,lesson:AnswerLesson):AnswerIssue|null {
  const {file,code,expected}=lesson;
  if (!file || !code || !expected) return null;
  if (!content.trim() || content.length>500000) return {kind:"incomplete"};
  if (file.endsWith(".ts")) {
    const actual=typescript(content,code);
    if (actual.error) return {kind:"syntax",line:actual.error};
    const reference=typescript(code,code);
    const required=declarations(reference);
    const actualParts=structure(actual);
    if(lesson.id==="ng-signal-01" && !/\bselectedSeat\s*=\s*signal\s*\(/.test(activeSource(actual))) return {kind:"incomplete",field:"selectedSeat"};
    for(const part of structure(reference)){
      if(!actualParts.has(part)) return {kind:"incomplete",field:part};
    }
    const found=declarations(actual);
    for (const [name,fields] of required) {
      const members=found.get(name);
      if (!members) return {kind:"incomplete",field:name.split(":")[1]};
      for (const field of fields) {
        if (!members.has(field)) return {kind:"incomplete",field};
      }
    }
    if (!expected.startsWith("//")) {
      const anchor=expected.match(/^(?:(?:export|private|readonly|const|class|interface|enum|function|type|return|import)\s+|[.@{]\s*)*([a-zA-Z_$][\w$]*)/)?.[1];
      let active=false;
      actual.tree.iterate({enter(node){
        if (/Comment|String|RegExp/.test(node.name)) return false;
        if (!node.node.firstChild && actual.source.slice(node.from,node.to)===anchor) active=true;
        return undefined;
      }});
      if (anchor && !active) return {kind:"incomplete",field:anchor};
    }
  } else if (file.endsWith(".json")) {
    try { JSON.parse(content); }
    catch { try { JSON.parse("{"+content+"}"); } catch { return {kind:"syntax"}; } }
  } else if (file.endsWith(".html") || file.endsWith(".css")) {
    // Angular permits self-closing custom elements.
    const markup=file.endsWith(".css") ? content : content.replace(/<([a-z][\w]*-[\w-]+)([^<>]*?)\/>/gi,"<$1$2></$1>");
    const result=parse(file.endsWith(".css")?css:html,markup);
    if (file.endsWith(".html") && code.includes("<") && !/<[a-z][\w-]*[\s>]/i.test(markup)) return {kind:"incomplete"};
    if (result.error) return {kind:"syntax",line:result.error};
    if (expected.trim().endsWith(">") && content.trim()===expected.trim() && code.trim()!==expected.trim()
        && /<\//.test(code) && !/<\//.test(content)) return {kind:"incomplete"};
  }
  return null;
}
