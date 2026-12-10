import { parser as javascriptParser } from "@lezer/javascript";
import { checkBuildAnswer } from "./guided-web-engine.js";

const typescriptParser = javascriptParser.configure({ dialect: "ts" });
const words = (input) => input.replace(/\s+/g, " ").trim();
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const htmlBoolean = new Set(["disabled", "required", "multiple", "checked", "selected", "hidden", "open", "readonly", "autofocus"]);
const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

function htmlNodes(parent) {
  return [...parent.childNodes].flatMap(node => {
    if (node.nodeType === 3) return words(node.textContent) ? [["text", words(node.textContent)]] : [];
    if (node.nodeType !== 1) return [];
    const attributes = Array.from(node.attributes, ({ name, value }) => [
      name, htmlBoolean.has(name) ? true : name === "class" ? words(value).split(" ").sort().join(" ") : value
    ]).sort(([a], [b]) => a.localeCompare(b));
    return [[node.localName, attributes, htmlNodes(node)]];
  });
}

function markupCheck(step, input) {
  const parse = source => {
    const template = document.createElement("template");
    template.innerHTML = source;
    return template;
  };
  const expected = htmlNodes(parse(step.canonical).content);
  const submitted = parse(input);
  const actual = htmlNodes(submitted.content);
  if (same(actual, expected)) return { code: submitted.innerHTML };
  const first = expected[0];
  if (actual[0]?.[0] !== first[0] || actual.length !== expected.length) {
    return { error: ["ابدأ بعنصر " + first[0] + " واكتب الجزء المطلوب بس.", "Start with " + first[0] + " and include only the requested markup."] };
  }
  const missing = first[1].find(attr => !actual[0][1].some(candidate => same(attr, candidate)));
  return { error: missing
    ? ["راجع الخاصية " + missing[0] + " في وسم " + first[0] + ".", "Check " + missing[0] + " on the " + first[0] + " tag."]
    : ["راجع ترتيب العناصر الداخلية والنص داخل " + first[0] + " حسب السؤال.", "Check the inner elements and text inside " + first[0] + " against the task."] };
}

function cssCheck(step, input) {
  const css = input.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  const block = /^([^{}]+)\{([^{}]*)\}$/.exec(css);
  if (block && words(block[1]) !== words(step.selector)) {
    return { error: ["السطر مطلوب داخل " + step.selector + ". راجع اسم المحدّد.", "Put the declaration in " + step.selector + ". Check the selector."] };
  }
  const source = (block ? block[2] : css).trim();
  if (!step.allowed) return checkBuildAnswer(step, source, []);
  const declaration = /^([a-z-]+)\s*:\s*([^;{}]+?)\s*;?$/i.exec(source);
  if (declaration?.[1].toLowerCase() !== step.property) return checkBuildAnswer(step, source, []);
  const value = declaration[2];
  const style = typeof document === "undefined" ? null : document.createElement("div").style;
  const normalize = candidate => {
    if (!style) return words(candidate).toLowerCase().replace(/\s*([,()])\s*/g, "$1");
    style.cssText = "";
    style.setProperty(step.property, candidate);
    return style.getPropertyValue(step.property);
  };
  const parsed = normalize(value);
  if (parsed && step.allowed.some(candidate => normalize(candidate) === parsed)) return { code: step.property + ": " + value + ";" };
  return { error: ["خاصية " + step.property + " موجودة. راجع قيمتها أو الوحدة حسب السؤال.", "You used " + step.property + ". Check its value and unit against the task."] };
}

// A literal's value is compared without running the learner's source.
function stringValue(source) {
  if (source[0] === "`" && source.includes("${")) return source;
  return source.slice(1, -1).replace(/\\(u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|\r?\n|[^\r\n])/gi, (_, escape) => {
    if (/^[ux][\da-f]/i.test(escape) || escape.startsWith("u{")) {
      const point = parseInt(escape.replace(/^[ux]\{?|\}$/g, ""), 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : _;
    }
    return { n: "\n", r: "\r", t: "\t", b: "\b", v: "\v", f: "\f", "0": "\0", "\n": "", "\r\n": "" }[escape] ?? escape;
  });
}

function scriptShape(parser, source, wrap, options) {
  const code = wrap(source);
  function read(node, scope = new Map()) {
    const kind = node.name;
    const raw = code.slice(node.from, node.to);
    if (node.type.isError) throw new SyntaxError("Incomplete code");
    if (kind === "LineComment" || kind === "BlockComment" || kind === ";") return null;
    if (kind === "String" || (kind === "TemplateString" && !raw.includes("${"))) return ["String", stringValue(raw)];
    if (kind === "Number" && Number.isFinite(Number(raw.replace(/_/g, "")))) return [kind, Number(raw.replace(/_/g, ""))];
    if (kind === "VariableName") return [kind, scope.get(raw) || raw];
    const children = [];
    for (let child = node.firstChild; child; child = child.nextSibling) children.push(child);
    if (!children.length) return [kind, raw];
    if (kind === "ArrowFunction" && !options.typed) {
      const [params, arrow, body] = children;
      const identifiers = params?.name === "ParamList" ? [...params.getChildren("VariableDefinition")] : [params];
      const simple = params && arrow?.name === "Arrow" && identifiers.every(item => item.name === "VariableDefinition")
        && /^\(?\s*(?:[$\w]+\s*(?:,\s*[$\w]+\s*)*)?\)?$/.test(code.slice(params.from, params.to));
      if (simple && body) {
        const nested = new Map(scope);
        identifiers.forEach((item, index) => nested.set(code.slice(item.from, item.to), "parameter-" + index));
        const bodyNodes = body.name === "Block" ? body.getChildren("ReturnStatement") : [];
        const returnStatement = bodyNodes[0];
        if (returnStatement && body.firstChild?.nextSibling?.from === returnStatement.from &&
            returnStatement.nextSibling?.name === "}") {
          const result = returnStatement.firstChild?.nextSibling;
          if (result && result.name !== ";") return [kind, identifiers.length, read(result, nested)];
        }
        return [kind, identifiers.length, read(body, nested)];
      }
    }
    const parts = children.map(child => read(child, scope)).filter(Boolean);
    if (kind === "ParenthesizedExpression" && parts.length === 3 && !raw.includes("?.")) return parts[1];
    if (["ArgList", "ArrayExpression", "ObjectExpression", "ParamList"].includes(kind) &&
        parts.at(-2)?.[0] === ",") parts.splice(-2, 1);
    if (kind === "MemberExpression" && parts.length === 4 && parts[1][0] === "[" && parts[2][0] === "String"
        && /^[A-Za-z_$][\w$]*$/.test(parts[2][1])) return [kind, parts[0], [".", "."], ["PropertyName", parts[2][1]]];
    if (!options.typed && kind === "VariableDeclaration" && !options.requireConst && ["let", "const"].includes(parts[0]?.[0])) {
      parts[0] = ["Binding", "let-or-const"];
    }
    if (!options.typed && kind === "UnaryExpression" && parts[0]?.[1] === "+") {
      return ["CallExpression", ["VariableName", "Number"], ["ArgList", ["(", "("], parts[1], [")", ")"]]];
    }
    if (!options.typed && kind === "BinaryExpression" && parts.length === 3 &&
        [parts[0], parts[2]].every(item => ["VariableName", "Number"].includes(item[0]))) {
      if (parts[1][1] === "*") {
        const operands = [parts[0], parts[2]].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
        return [kind, operands[0], parts[1], operands[1]];
      }
      const reversed = { "<": ">", "<=": ">=" }[parts[1][1]];
      if (reversed) return [kind, parts[2], [parts[1][0], reversed], parts[0]];
    }
    return [kind, ...parts];
  }
  return read(parser.parse(code).topNode);
}

function angularMarkupShape(source) {
  const tokens = [];
  const chunks = source.match(/<\/?[\w-]+(?:"[^"]*"|'[^']*'|[^'">])*?>|[^<]+/g) || [];
  if (chunks.join("") !== source) throw new SyntaxError("Incomplete template");
  for (const segment of chunks) {
    if (!segment.startsWith("<")) {
      const content = words(segment).replace(/\{\{\s*(.*?)\s*\}\}/g, (_, code) => "{{" + code.replace(/\s*([().])\s*/g, "$1") + "}}");
      if (content) tokens.push(["text", content.startsWith("@") ? content.replace(/\s*([(){};])\s*/g, "$1").replace(/'/g, '"') : content]);
      continue;
    }
    const parts = /^<(\/?)([\w-]+)([\s\S]*?)(\/?)>$/.exec(segment);
    if (!parts) throw new SyntaxError("Incomplete tag");
    const [, close, name, attributes, selfClose] = parts;
    if (close) { tokens.push(["close", name]); continue; }
    const attrs = [...attributes.matchAll(/([^\s=<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)]
      .map(([, key, double, single, bare]) => [key, (double ?? single ?? bare ?? "").trim()])
      .sort(([a], [b]) => a.localeCompare(b));
    tokens.push(["open", name, attrs]);
    if (selfClose && !voidTags.has(name)) tokens.push(["close", name]);
  }
  return tokens;
}

function checkScript(step, input) {
  const typed = step.kind === "angular";
  const template = typed && /^(?:<|@(?:if|else|for|empty|switch|defer|placeholder)\b)/.test(step.canonical);
  const options = { typed, requireConst: /\bconst\b/.test(step.task?.[1] || "") };
  const parser = typed ? typescriptParser : javascriptParser;
  const wrappers = typed ? [
    code => code, code => "class Exercise {\n" + code + "\n}",
    code => "const exercise = {\n" + code + "\n};", code => "const exercise = (" + code + ");",
    code => code + "\nclass Exercise {}"
  ] : [code => code];
  let expected, shape;
  if (template) shape = angularMarkupShape;
  else {
    for (const wrap of wrappers) {
      const candidate = source => scriptShape(parser, source, wrap, options);
      try { expected = candidate(step.canonical); shape = candidate; break; } catch {}
    }
  }
  if (!shape) return input.trim() === step.canonical.trim() ? { code: input.trim() }
    : { error: ["راجع الجزء المطلوب في الكود المحيط.", "Check the requested edit in the surrounding code."] };
  try {
    expected ??= shape(step.canonical);
    if (same(expected, shape(input))) return { code: input.trim() };
  } catch {
    return { error: template
      ? ["في جزء ناقص في القالب. راجع الوسوم وعلامات الاقتباس.", "The template is incomplete. Check its tags and quotes."]
      : ["راجع الأقواس والاقتباسات وتركيب السطر قبل تشغيله.", "Check the statement, brackets, and quotes before running."] };
  }
  return { error: [
    "المقطع اتقرأ. راجع القيمة أو العملية المحددة في السؤال. " + step.task[0],
    "The snippet was read. Check the value or operation specified by the task. " + step.task[1]
  ] };
}

export function checkWebSnippet(step, input) {
  if (step.kind === "html" && step.canonical) return markupCheck(step, input);
  if (step.kind === "css") return cssCheck(step, input);
  if (step.kind === "js" || step.kind === "angular") return checkScript(step, input);
  return checkBuildAnswer(step, input, []);
}
