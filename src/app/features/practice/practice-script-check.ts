import {parser as javascriptParser} from "@lezer/javascript";
import type {Parser,SyntaxNode} from "@lezer/common";
import type {Step,Pair,Result} from "./lab-model";
const typescriptParser=javascriptParser.configure({dialect:"ts"});
const words=(input:string)=>input.replace(/\s+/g," ").trim();
const same=(left:unknown,right:unknown)=>JSON.stringify(left)===JSON.stringify(right);
const voidTags=new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
// Normalization uses heterogeneous positional tuples inherited from the legacy
// AST representation. Keep the untyped slots private; inputs and outputs are typed.
type Shape=[string,...any[]];
type Wrapper=(source:string)=>string;
// A literal's value is compared without running the learner's source.
function stringValue(source:string):string {
  if (source[0] === "`" && source.includes("${")) return source;
  return source.slice(1, -1).replace(/\\(u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|\r?\n|[^\r\n])/gi, (whole:string, escape:string) => {
    if (/^[ux][\da-f]/i.test(escape) || escape.startsWith("u{")) {
      const point = parseInt(escape.replace(/^[ux]\{?|\}$/g, ""), 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    }
    return ({ n: "\n", r: "\r", t: "\t", b: "\b", v: "\v", f: "\f", "0": "\0", "\n": "", "\r\n": "" } as Record<string,string>)[escape] ?? escape;
  });
}

function isStringLike(node:Shape|null|undefined):boolean {
  return node?.[0] === "String" || node?.[0] === "TemplateString";
}

function invertComparison(expr:Shape|null):Shape|null {
  if (expr?.[0] === "BinaryExpression" && expr.length === 4) {
    const op = expr[2]?.[1];
    const opposite = ({ ">": "<=", "<=": ">", "<": ">=", ">=": "<", "===": "!==", "!==": "===", "==": "!=", "!=": "==" } as Record<string,string>)[op];
    if (opposite) return ["BinaryExpression", expr[1], [expr[2][0], opposite], expr[3]];
  }
  return null;
}

function normalizeBinary(parts:Shape[]):Shape {
  if (parts.length !== 3) return ["BinaryExpression", ...parts];
  const [left, opNode, right] = parts;
  const op = opNode?.[1];
  if (op === "+" && same(left, right) && !isStringLike(left)) {
    const operands = [["Number", 2], left].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return ["BinaryExpression", operands[0], ["ArithOp", "*"], operands[1]];
  }
  if (op === "*" || op === "===" || op === "!==" || (op === "+" && !isStringLike(left) && !isStringLike(right))) {
    const operands = [left, right].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return ["BinaryExpression", operands[0], opNode, operands[1]];
  }
  const reversed = ({ "<": ">", "<=": ">=" } as Record<string,string>)[op];
  if (reversed) return ["BinaryExpression", right, [opNode[0], reversed], left];
  return ["BinaryExpression", left, opNode, right];
}

function normalizeConditional(test:Shape, consequent:Shape, alternate:Shape):Shape {
  if (same(consequent, ["BooleanLiteral", "false"]) && same(alternate, ["BooleanLiteral", "true"])) {
    return ["UnaryExpression", ["LogicOp", "!"], test];
  }
  // A ternary explicitly returning booleans is not equivalent to an arbitrary truthy value.
  if (same(consequent, ["BooleanLiteral", "true"]) && same(alternate, ["BooleanLiteral", "false"]) &&
      (test?.[0] === "BooleanLiteral" || test?.[0] === "UnaryExpression" && test[1]?.[1] === "!" ||
       test?.[0] === "BinaryExpression" && ["===","!==","==","!=",">","<",">=","<="].includes(test[2]?.[1]))) {
    return test;
  }
  // Canonicalize `a >= b ? x : y` vs `b > a ? y : x` by normalizing `>=` to `>` with swapped branches.
  if (test?.[0] === "BinaryExpression" && test[2]?.[1] === ">=") {
    const inverted = invertComparison(test);
    if (inverted) {
      const normalizedInverted = normalizeBinary([inverted[1], inverted[2], inverted[3]]);
      return ["ConditionalExpression", normalizedInverted, ["LogicOp", "?"], alternate, ["LogicOp", ":"], consequent];
    }
  }
  return ["ConditionalExpression", test, ["LogicOp", "?"], consequent, ["LogicOp", ":"], alternate];
}

function unwrapSingleStatement(node:Shape):Shape {
  if (node?.[0] === "Block" && node.length === 4 && node[1]?.[0] === "{" && node[3]?.[0] === "}") {
    return node[2];
  }
  return node;
}

function normalizeBlockStatements(parts:Shape[]):Shape {
  if (parts.length === 4 && parts[0]?.[0] === "{" && parts[3]?.[0] === "}") {
    const first = parts[1];
    const second = parts[2];
    let incVar:Shape|null = null;
    if (first?.[0] === "ExpressionStatement") {
      const expr = first[1];
      // count++ or ++count
      if (expr?.[0] === "PostfixExpression" && expr[2]?.[1] === "++" && expr[1]?.[0] === "VariableName") incVar = expr[1];
      else if (expr?.[0] === "UnaryExpression" && expr[1]?.[1] === "++" && expr[2]?.[0] === "VariableName") incVar = expr[2];
      // count += 1
      else if (expr?.[0] === "AssignmentExpression" && expr[1]?.[0] === "VariableName" && expr[2]?.[1] === "+=" && same(expr[3], ["Number", 1])) incVar = expr[1];
      // count = count + 1
      else if (expr?.[0] === "AssignmentExpression" && expr[1]?.[0] === "VariableName" && expr[2]?.[1] === "="
        && expr[3]?.[0] === "BinaryExpression" && expr[3][2]?.[1] === "+"
        && ((same(expr[3][1], expr[1]) && same(expr[3][3], ["Number", 1])) || (same(expr[3][3], expr[1]) && same(expr[3][1], ["Number", 1])))) {
        incVar = expr[1];
      }
    }
    if (incVar && second?.[0] === "ExpressionStatement" && second[1]?.[0] === "AssignmentExpression" && same(second[1][3], incVar)) {
      return ["Block", parts[0], ["ExpressionStatement", ["AssignmentExpression", second[1][1], second[1][2], ["UnaryExpression", ["ArithOp", "++"], incVar]]], parts[3]];
    }
  }
  return ["Block", ...parts];
}

function readParamNames(paramNode:SyntaxNode, code:string):string[] {
  const names:string[] = [];
  function walk(node:SyntaxNode|null):void {
    if (!node) return;
    if (node.name === "VariableDefinition") {
      names.push(code.slice(node.from, node.to));
      return;
    }
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.name === "TypeAnnotation") continue;
      walk(child);
    }
  }
  walk(paramNode);
  return names;
}

function scriptShape(parser:Parser, source:string, wrap:Wrapper, options:{typed:boolean}):Shape|null {
  const code = wrap(source);
  function read(node:SyntaxNode, scope=new Map<string,string>()):Shape|null {
    const kind = node.name;
    const raw = code.slice(node.from, node.to);
    if (node.type.isError) throw new SyntaxError("Incomplete code");
    if (kind === "LineComment" || kind === "BlockComment" || kind === ";") return null;
    if (kind === "String" || (kind === "TemplateString" && !raw.includes("${"))) return ["String", stringValue(raw)];
    if (kind === "TemplateString" && /^\`\$\{([^}`]+)\}\`$/.test(raw)) {
      const interp = node.getChild("Interpolation");
      const inner = interp?.firstChild?.nextSibling;
      if (inner && inner.name !== "}") {
        return ["CallExpression", ["VariableName", "String"], ["ArgList", ["(", "("], read(inner, scope), [")", ")"]]];
      }
    }
    if (kind === "Number" && Number.isFinite(Number(raw.replace(/_/g, "")))) return [kind, Number(raw.replace(/_/g, ""))];
    if (kind === "VariableName") return [kind, scope.get(raw) || raw];
    if (kind === "VariableDefinition" && scope.has(raw)) return [kind, scope.get(raw)];
    const children:SyntaxNode[] = [];
    for (let child = node.firstChild; child; child = child.nextSibling) children.push(child);
    if (!children.length) return [kind, raw];

    // Normalize ArrowFunction & FunctionExpression identically with alpha-renamed parameters
    if (kind === "ArrowFunction" || (kind === "FunctionExpression" && !node.getChild("VariableDefinition"))) {
      const paramNode = children.find(c => c.name === "ParamList" || c.name === "VariableDefinition");
      const bodyNode = children.at(-1);
      const returnType = children.find(c => c.name === "TypeAnnotation");
      if (paramNode && bodyNode) {
        const paramNames = readParamNames(paramNode, code);
        const nested = new Map(scope);
        paramNames.forEach((name, idx) => nested.set(name, "parameter-" + idx));
        const normalizedParams = paramNode.name === "ParamList"
          ? read(paramNode, nested)
          : ["ParamList", ["VariableDefinition", "parameter-0"]];
        let normalizedBody = read(bodyNode, nested);
        if (normalizedBody?.[0] === "Block" && normalizedBody.length === 3 && normalizedBody[1]?.[0] === "{" && normalizedBody[2]?.[0] === "}") {
          // empty block
        } else if (normalizedBody?.[0] === "Block" && normalizedBody.length === 4) {
          const single = normalizedBody[2];
          if (single?.[0] === "ReturnStatement" && single.length === 3) {
            normalizedBody = single[2];
          } else if (single?.[0] === "ExpressionStatement" && single[1]?.[0] === "AssignmentExpression") {
            normalizedBody = single[1];
          }
        }
        return ["Function", normalizedParams, returnType ? read(returnType, nested) : null, normalizedBody];
      }
    }

    // Alpha-rename parameters inside FunctionDeclaration while preserving the function name
    if (kind === "FunctionDeclaration") {
      const paramNode = children.find(c => c.name === "ParamList");
      if (paramNode) {
        const paramNames = readParamNames(paramNode, code);
        const nested = new Map(scope);
        paramNames.forEach((name, idx) => nested.set(name, "parameter-" + idx));
        const parts = children.map(child => {
          if (child.name === "VariableDefinition") return ["VariableDefinition", code.slice(child.from, child.to)] as Shape;
          return read(child, nested);
        }).filter((value):value is Shape=>value!==null);
        return [kind, ...parts];
      }
    }

    const parts = children.map(child => read(child, scope)).filter((value):value is Shape=>value!==null);

    if (kind === "ParenthesizedExpression" && parts.length === 3 && !raw.includes("?.")) return parts[1];
    if (["ArgList", "ArrayExpression", "ObjectExpression", "ParamList"].includes(kind) &&
        parts.at(-2)?.[0] === ",") parts.splice(-2, 1);
    if (kind === "ParamList") {
      return ["ParamList", ...parts.filter(p => p[0] !== "(" && p[0] !== ")")];
    }

    // VariableDefinition inside ParamList (leaf already handled above, compound check here)
    if (kind === "VariableDeclaration" && ["let", "const"].includes(parts[0]?.[0])) {
      parts[0] = ["Binding", "let-or-const"];
    }

    // TypeScript: Array<T> -> T[]
    if (options.typed && kind === "ParameterizedType" && parts[0]?.[1] === "Array" && parts[1]?.[0] === "TypeArgList" && parts[1].length === 4) {
      return ["ArrayType", parts[1][2], ["[", "["], ["]", "]"]];
    }

    // TypeScript: interface / ObjectType member order normalization
    if (options.typed && kind === "ObjectType" && parts.length >= 4 && parts[0]?.[0] === "{" && parts.at(-1)?.[0] === "}") {
      const members = parts.slice(1, -1).filter(item => item[0] !== "," && item[0] !== ";");
      members.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
      return ["ObjectType", parts[0], ...members, parts.at(-1)];
    }

    // MemberExpression normalizations: obj["prop"] -> obj.prop, innerText -> textContent
    if (kind === "MemberExpression") {
      if (parts.length === 4 && parts[1]?.[0] === "[" && parts[2]?.[0] === "String"
          && /^[A-Za-z_$][\w$]*$/.test(parts[2][1])) {
        const prop = parts[2][1] === "innerText" ? "textContent" : parts[2][1];
        return [kind, parts[0], [".", "."], ["PropertyName", prop]];
      }
      if (parts.length === 3 && parts[1]?.[0] === "." && parts[2]?.[0] === "PropertyName" && parts[2][1] === "innerText") {
        return [kind, parts[0], parts[1], ["PropertyName", "textContent"]];
      }
    }

    // Unary +x -> Number(x)
    if (kind === "UnaryExpression" && parts[0]?.[1] === "+") {
      return ["CallExpression", ["VariableName", "Number"], ["ArgList", ["(", "("], parts[1], [")", ")"]]];
    }

    // CallExpression normalizations
    if (kind === "CallExpression" && parts.length === 2 && parts[1]?.[0] === "ArgList") {
      const callee = parts[0];
      const args = parts[1].slice(2, -1).filter((a:Shape) => a[0] !== ",");
      // parseInt(x) / parseInt(x, 10) / parseFloat(x) -> Number(x)
      if (callee?.[0] === "VariableName" && (callee[1] === "parseInt" || callee[1] === "parseFloat") && args.length >= 1) {
        if (callee[1] === "parseFloat" || args.length === 1 || same(args[1], ["Number", 10])) {
          return ["CallExpression", ["VariableName", "Number"], ["ArgList", ["(", "("], args[0], [")", ")"]]];
        }
      }
      // x.toString() -> String(x)
      if (callee?.[0] === "MemberExpression" && callee[3]?.[1] === "toString" && args.length === 0) {
        return ["CallExpression", ["VariableName", "String"], ["ArgList", ["(", "("], callee[1], [")", ")"]]];
      }
      // arr.at(-1) -> arr[arr.length - 1]
      if (callee?.[0] === "MemberExpression" && callee[3]?.[1] === "at" && args.length === 1
          && args[0]?.[0] === "UnaryExpression" && args[0][1]?.[1] === "-" && same(args[0][2], ["Number", 1])) {
        const arr = callee[1];
        return ["MemberExpression", arr, ["[", "["],
          ["BinaryExpression", ["MemberExpression", arr, [".", "."], ["PropertyName", "length"]], ["ArithOp", "-"], ["Number", 1]],
          ["]", "]"]];
      }
    }

    // NewExpression: new FormControl(init, [validator]) -> new FormControl(init, validator)
    if (options.typed && kind === "NewExpression" && parts[1]?.[1] === "FormControl" && parts[2]?.[0] === "ArgList") {
      const argList = [...parts[2]];
      const lastArgIdx = argList.length - 2;
      const lastArg = argList[lastArgIdx];
      if (lastArg?.[0] === "ArrayExpression" && lastArg.length === 4 && lastArg[1]?.[0] === "[" && lastArg[3]?.[0] === "]") {
        argList[lastArgIdx] = lastArg[2];
        return [kind, parts[0], parts[1], argList];
      }
    }

    if (kind === "BinaryExpression") {
      return normalizeBinary(parts);
    }

    if (kind === "ConditionalExpression" && parts.length === 5) {
      return normalizeConditional(parts[0], parts[2], parts[4]);
    }

    // if (cond) { lhs = a; } else { lhs = b; } -> lhs = cond ? a : b
    if (kind === "IfStatement" && parts.length === 5 && parts[3]?.[0] === "else") {
      const cond = parts[1];
      const thenStmt = unwrapSingleStatement(parts[2]);
      const elseStmt = unwrapSingleStatement(parts[4]);
      if (thenStmt?.[0] === "ExpressionStatement" && elseStmt?.[0] === "ExpressionStatement"
          && thenStmt[1]?.[0] === "AssignmentExpression" && elseStmt[1]?.[0] === "AssignmentExpression"
          && same(thenStmt[1][1], elseStmt[1][1]) && thenStmt[1][2]?.[1] === "=" && elseStmt[1][2]?.[1] === "=") {
        return ["ExpressionStatement", ["AssignmentExpression", thenStmt[1][1], thenStmt[1][2],
          normalizeConditional(cond, thenStmt[1][3], elseStmt[1][3])]];
      }
    }

    // AssignmentExpression normalizations
    if (kind === "AssignmentExpression" && parts.length === 3 && parts[1]?.[1] === "=") {
      // button.onclick = fn -> button.addEventListener("click", fn)
      if (parts[0]?.[0] === "MemberExpression" && parts[0][3]?.[1] === "onclick") {
        return ["CallExpression",
          ["MemberExpression", parts[0][1], [".", "."], ["PropertyName", "addEventListener"]],
          ["ArgList", ["(", "("], ["String", "click"], [",", ","], parts[2], [")", ")"]]];
      }
      // target.textContent = String(x) -> target.textContent = x
      if (parts[0]?.[0] === "MemberExpression" && parts[0][3]?.[1] === "textContent"
          && parts[2]?.[0] === "CallExpression" && parts[2][1]?.[1] === "String" && parts[2][2]?.length === 4) {
        return [kind, parts[0], parts[1], parts[2][2][2]];
      }
    }

    if (kind === "Block") {
      return normalizeBlockStatements(parts);
    }

    return [kind, ...parts];
  }
  return read(parser.parse(code).topNode);
}

function normalizeAngularExpr(expr:string, loopVar:string|null):string {
  let out = expr.trim()
    .replace(/\bthis\./g, "")
    .replace(/'/g, '"')
    .replace(/\s*([().])\s*/g, "$1")
    .replace(/\s*===\s*true\b/g, "");
  if (loopVar) {
    out = out.replace(new RegExp("\\b" + loopVar + "\\b", "g"), "$item");
  }
  return out;
}

function angularMarkupShape(source:string, canonicalHasButtonType = true):Shape[] {
  let loopVar:string|null = null;
  const forMatch = /@for\s*\(\s*([A-Za-z_$][\w$]*)\s+of\s+/.exec(source);
  if (forMatch) loopVar = forMatch[1];

  const tokens:Shape[] = [];
  const chunks = source.match(/<\/?[\w-]+(?:"[^"]*"|'[^']*'|[^'">])*?>|[^<]+/g) || [];
  if (chunks.join("") !== source) throw new SyntaxError("Incomplete template");
  for (const segment of chunks) {
    if (!segment.startsWith("<")) {
      let content = words(segment).replace(/\{\{\s*(.*?)\s*\}\}/g, (_, code) => "{{" + normalizeAngularExpr(code, loopVar) + "}}");
      if (content) {
        if (content.startsWith("@")) {
          content = content
            .replace(/\bthis\./g, "")
            .replace(/'/g, '"')
            .replace(/\s*===\s*true\b/g, "")
            .replace(/\s*([(){};])\s*/g, "$1");
          if (loopVar) {
            content = content.replace(new RegExp("(?<=@for\\(|track\\s+|\\b)" + loopVar + "\\b", "g"), "$item");
          }
        }
        tokens.push(["text", content]);
      }
      continue;
    }
    const parts = /^<(\/?)([\w-]+)([\s\S]*?)(\/?)>$/.exec(segment);
    if (!parts) throw new SyntaxError("Incomplete tag");
    const [, close, name, attributes, selfClose] = parts;
    if (close) { tokens.push(["close", name]); continue; }
    const attrs = [...attributes.matchAll(/([^\s=<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)]
      .map(([, key, double, single, bare]) => {
        const rawVal = (double ?? single ?? bare ?? "").trim();
        const isBinding = key.startsWith("[") || key.startsWith("(");
        return [key, isBinding ? normalizeAngularExpr(rawVal, loopVar) : rawVal];
      })
      .filter(([key, val]) => !(name === "button" && !canonicalHasButtonType && key === "type" && val.toLowerCase() === "button"))
      .sort(([a], [b]) => a.localeCompare(b));
    tokens.push(["open", name, attrs]);
    if (selfClose && !voidTags.has(name)) tokens.push(["close", name]);
  }
  return tokens;
}

export function isValidJsSyntax(source:unknown):boolean {
  if (typeof source !== "string" || !source.trim()) return false;
  try {
    const tree = javascriptParser.parse(source);
    let hasError = false;
    tree.iterate({
      enter(node) {
        if (node.type.isError) { hasError = true; return false; }
        return undefined;
      }
    });
    return !hasError;
  } catch {
    return false;
  }
}

// Report a differing checked token without disclosing the reference answer.
function scriptDifference(actual:unknown, expected:unknown):Pair|null {
  if (same(actual,expected) || !Array.isArray(actual) || !Array.isArray(expected)) return null;
  if (actual[0] === expected[0] && ["VariableName","PropertyName","VariableDefinition","ArithOp","CompareOp","LogicOp","Number","String","BooleanLiteral"].includes(actual[0]) &&
      typeof actual[1] !== "object" && actual[1] !== undefined && !String(actual[1]).startsWith("$")) {
    const value=String(actual[1]).slice(0,60);
    return /Op$/.test(actual[0]) ? ["راجع المعامل "+value+" في محاولتك.","Check the operator "+value+" in your attempt."] :
      ["راجع القيمة أو الاسم «"+value+"» في محاولتك.","Check the value or name “"+value+"” in your attempt."];
  }
  for(let i=0;i<Math.min(actual.length,expected.length);i++){
    if(!same(actual[i],expected[i])){
      const detail=scriptDifference(actual[i],expected[i]);
      if(detail)return detail;
    }
  }
  return null;
}
export function checkScript(step:Step, input:string):Result {
  const canonical=step.canonical;
  if(typeof canonical!=="string")return {error:["تعذّر التحقق من مرجع التمرين.","Exercise reference is unavailable."]};
  const typed = step.kind === "angular";
  const template = typed && /^(?:<|@(?:if|else|for|empty|switch|defer|placeholder)\b)/.test(canonical);
  const canonicalHasButtonType = template && /<button\b[^>]*\btype\s*=/i.test(canonical);
  const options = { typed };
  const parser = typed ? typescriptParser : javascriptParser;
  const wrappers:Wrapper[] = typed ? [
    code => code, code => "class Exercise {\n" + code + "\n}",
    code => "const exercise = {\n" + code + "\n};", code => "const exercise = (" + code + ");",
    code => code + "\nclass Exercise {}"
  ] : [code => code];
  let expected:unknown, actual:unknown;
  let shape:((source:string)=>unknown)|undefined;
  if (template) shape = source => angularMarkupShape(source, canonicalHasButtonType);
  else {
    for (const wrap of wrappers) {
      const candidate = (source:string) => scriptShape(parser, source, wrap, options);
      try { expected = candidate(canonical); shape = candidate; break; } catch {}
    }
  }
  if (!shape) return input.trim() === canonical.trim() ? { code: input.trim() }
    : { error: ["راجع الجزء المطلوب في الكود المحيط.", "Check the requested edit in the surrounding code."] };
  try {
    expected ??= shape(canonical);
    actual=shape(input);
    if (same(expected, actual)) return { code: input.trim() };
  } catch {
    return {
      syntaxError: true,
      error: template
        ? ["في جزء ناقص في القالب. راجع الوسوم وعلامات الاقتباس.", "The template is incomplete. Check its tags and quotes."]
        : ["راجع الأقواس والاقتباسات وتركيب السطر قبل تشغيله.", "Check the statement, brackets, and quotes before running."]
    };
  }
  const difference=scriptDifference(actual,expected);
  if(difference)return {error:difference};
  return { error: [
    "المقطع اتقرأ. راجع القيمة أو العملية المحددة في السؤال. " + step.task[0],
    "The snippet was read. Check the value or operation specified by the task. " + step.task[1]
  ] };
}

