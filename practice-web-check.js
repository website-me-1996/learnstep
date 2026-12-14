import { parser as javascriptParser } from "@lezer/javascript";
import { checkBuildAnswer } from "./guided-web-engine.js";
import { htmlSyntaxError, isSafeExtraHtmlAttribute, matchesHtmlAttribute } from "./html-answer-check.js";

const typescriptParser = javascriptParser.configure({ dialect: "ts" });
const words = (input) => input.replace(/\s+/g, " ").trim();
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const htmlBoolean = new Set(["disabled", "required", "multiple", "checked", "selected", "hidden", "open", "readonly", "autofocus"]);
const htmlEnumAttrs = new Set(["type", "scope", "dir", "method", "autocomplete", "target", "rel", "loading", "decoding", "crossorigin"]);
const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

const cssNamedColors = {
  black: [0, 0, 0], silver: [192, 192, 192], gray: [128, 128, 128], grey: [128, 128, 128],
  white: [255, 255, 255], maroon: [128, 0, 0], red: [255, 0, 0], purple: [128, 0, 128],
  fuchsia: [255, 0, 255], magenta: [255, 0, 255], green: [0, 128, 0], lime: [0, 255, 0],
  olive: [128, 128, 0], yellow: [255, 255, 0], navy: [0, 0, 128], blue: [0, 0, 255],
  teal: [0, 128, 128], aqua: [0, 255, 255], cyan: [0, 255, 255], orange: [255, 165, 0],
  rebeccapurple: [102, 51, 153], crimson: [220, 20, 60], coral: [255, 127, 80],
  gold: [255, 215, 0], indigo: [75, 0, 130], tomato: [255, 99, 71], slategray: [112, 128, 144],
  slategrey: [112, 128, 144], darkblue: [0, 0, 139], darkgreen: [0, 100, 0], darkred: [139, 0, 0],
  lightblue: [173, 216, 230], lightgreen: [144, 238, 144], lightgray: [211, 211, 211], lightgrey: [211, 211, 211],
  honeydew: [240, 255, 240], mintcream: [245, 255, 250], aliceblue: [240, 248, 255], ivory: [255, 255, 240]
};

const cssPropertyAliases = {
  "margin-block-end": ["margin-block-end", "margin-bottom"],
  "margin-bottom": ["margin-bottom", "margin-block-end"],
  "margin-block-start": ["margin-block-start", "margin-top"],
  "margin-top": ["margin-top", "margin-block-start"],
  "overflow-wrap": ["overflow-wrap", "word-wrap"],
  "word-wrap": ["word-wrap", "overflow-wrap"]
};

function htmlNodes(parent) {
  return [...parent.childNodes].flatMap(node => {
    if (node.nodeType === 3) {
      const normalizedText = words(node.textContent).replace(/\.$/, "").toLowerCase();
      return normalizedText ? [["text", normalizedText]] : [];
    }
    if (node.nodeType !== 1) return [];
    const attributes = Array.from(node.attributes, ({ name, value }) => {
      const trimmed = value.trim();
      const val = htmlBoolean.has(name) ? true
        : name === "class" ? words(trimmed).split(" ").filter(Boolean).sort().join(" ")
        : htmlEnumAttrs.has(name) ? trimmed.toLowerCase()
        : value;
      return [name, val];
    }).sort(([a], [b]) => a.localeCompare(b));
    return [[node.localName, attributes, htmlNodes(node)]];
  });
}

function markupDifference(expected, actual, parent = "HTML") {
  if (expected.length !== actual.length) return [
    "راجع عدد العناصر أو النص داخل " + parent + ".",
    "Check the number of elements or text inside " + parent + "."
  ];
  for (let i = 0; i < expected.length; i++) {
    const [tag, attrs, children] = expected[i];
    const [actualTag, actualAttrs, actualChildren] = actual[i];
    if (tag !== actualTag) return ["المطلوب " + tag + " في هذا المكان. الموجود " + actualTag + ".", "Expected " + tag + " here, found " + actualTag + "."];
    if (tag === "text") {
      if (attrs !== actualAttrs) return ["راجع النص داخل " + parent + ".", "Check the text inside " + parent + "."];
      continue;
    }
    for (const [name, value] of attrs) {
      const found = actualAttrs.find(attr => attr[0] === name);
      if (!found || !matchesHtmlAttribute(name, found[1], value)) return [
        "راجع الخاصية " + name + " في وسم " + tag + ".",
        "Check the " + name + " attribute on " + tag + "."
      ];
    }
    for (const [name] of actualAttrs) {
      if (!attrs.some(attr => attr[0] === name) && !isSafeExtraHtmlAttribute(name)) return [
        "الخاصية الإضافية " + name + " في وسم " + tag + " مش مناسبة للخطوة دي.",
        "The extra attribute " + name + " on " + tag + " is not allowed in this step."
      ];
    }
    const childError = markupDifference(children, actualChildren, tag);
    if (childError) return childError;
  }
  return null;
}

function markupCheck(step, input) {
  const syntax = htmlSyntaxError(input);
  if (syntax) return { error: syntax };
  const parse = source => {
    const template = document.createElement("template");
    template.innerHTML = source;
    return template;
  };
  const expected = htmlNodes(parse(step.canonical).content);
  const submitted = parse(input);
  const actual = htmlNodes(submitted.content);
  const error = markupDifference(expected, actual);
  return error ? { error } : { code: submitted.innerHTML };
}

function normalizeColorToken(token) {
  const lower = token.trim().toLowerCase();
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/.exec(lower)?.[1];
  if (hex) {
    const ch = (hex.length === 3 ? [...hex].map(c => c + c) : hex.match(/../g)).map(c => parseInt(c, 16));
    return "rgb(" + ch[0] + "," + ch[1] + "," + ch[2] + ")";
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*(?:1|100%))?\s*\)$/.exec(lower);
  if (rgb) return "rgb(" + Number(rgb[1]) + "," + Number(rgb[2]) + "," + Number(rgb[3]) + ")";
  const hsl = /^hsla?\(\s*(\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%\s*[,\s]\s*(\d+(?:\.\d+)?)%(?:\s*[,/]\s*(?:1|100%))?\s*\)$/.exec(lower);
  if (hsl) {
    const h = ((Number(hsl[1]) % 360) + 360) % 360;
    const s = Math.min(100, Math.max(0, Number(hsl[2]))) / 100;
    const l = Math.min(100, Math.max(0, Number(hsl[3]))) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
      : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return "rgb(" + Math.round((r1 + m) * 255) + "," + Math.round((g1 + m) * 255) + "," + Math.round((b1 + m) * 255) + ")";
  }
  if (Object.hasOwn(cssNamedColors, lower)) {
    const ch = cssNamedColors[lower];
    return "rgb(" + ch[0] + "," + ch[1] + "," + ch[2] + ")";
  }
  return null;
}

function normalizeCssNumberUnit(text) {
  return text
    .replace(/\b(\d+(?:\.\d+)?)rem\b/gi, (_, num) => {
      const px = Math.round(Number(num) * 16 * 1000) / 1000;
      return px + "px";
    })
    .replace(/\b0(?:px|rem|em|%|ch)\b/gi, "0")
    .replace(/\b(\d+)\.0+(?=[a-z%]|\b)/gi, "$1")
    .replace(/\b(\d+\.\d*?[1-9])0+(?=[a-z%]|\b)/gi, "$1");
}

function splitCssTokens(value) {
  const tokens = [];
  let depth = 0;
  let current = "";
  for (const ch of value.trim()) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (current) { tokens.push(current); current = ""; }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

function canonicalCssValue(property, candidate, style) {
  const stripped = candidate.replace(/\s*!important\s*$/i, "").trim();
  if (!stripped) return "";
  let base = stripped;
  if (style) {
    style.cssText = "";
    style.setProperty(property, stripped);
    const parsed = style.getPropertyValue(property);
    if (!parsed) return "";
    base = parsed;
  }
  let val = words(base).toLowerCase().replace(/\s*([,()])\s*/g, "$1").replace(/\s*\/\s*/g, " / ");
  val = normalizeCssNumberUnit(val);
  if (property === "font-weight") {
    if (val === "bold") return "700";
    if (val === "normal") return "400";
  }
  if (property === "overflow-wrap" || property === "word-wrap") {
    if (val === "break-word") return "anywhere";
  }
  if (property === "grid-template-columns" || property === "grid-template-rows") {
    val = val.replace(/repeat\(\s*(\d+)\s*,\s*([^)]+)\)/g, (full, count, track) => {
      const n = Number(count);
      if (!Number.isInteger(n) || n < 1 || n > 12) return full;
      return Array(n).fill(words(track)).join(" ");
    });
  }
  if (property === "grid-column") {
    if (val === "1 / span 2" || val === "span 2" || val === "1 / 3") return "1 / -1";
  }
  if (property === "border") {
    const tokens = splitCssTokens(val).map(tok => normalizeColorToken(tok) || normalizeCssNumberUnit(tok));
    return tokens.sort().join(" ");
  }
  const color = normalizeColorToken(val);
  if (color) return color;
  return val;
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
  const enteredProp = declaration?.[1].toLowerCase();
  const acceptedProps = cssPropertyAliases[step.property] || [step.property];
  if (!enteredProp || !acceptedProps.includes(enteredProp)) return checkBuildAnswer(step, source, []);
  const rawValue = declaration[2];
  const cleanValue = rawValue.replace(/\s*!important\s*$/i, "").trim();
  const style = typeof document === "undefined" ? null : document.createElement("div").style;
  const parsed = canonicalCssValue(enteredProp, rawValue, style);
  const allowedNormalized = step.allowed.map(candidate => canonicalCssValue(step.property, candidate, style));
  let matched = Boolean(parsed) && allowedNormalized.includes(parsed);
  if (!matched && step.property === "line-height" && step.allowed.length > 1) {
    const nums = step.allowed.map(Number).filter(Number.isFinite);
    const actualNum = Number(parsed);
    if (nums.length === step.allowed.length && Number.isFinite(actualNum)) {
      matched = actualNum >= Math.min(...nums) && actualNum <= Math.max(...nums);
    }
  }
  if (matched) return { code: enteredProp + ": " + cleanValue + ";" };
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

function isStringLike(node) {
  return node?.[0] === "String" || node?.[0] === "TemplateString";
}

function invertComparison(expr) {
  if (expr?.[0] === "BinaryExpression" && expr.length === 4) {
    const op = expr[2]?.[1];
    const opposite = { ">": "<=", "<=": ">", "<": ">=", ">=": "<", "===": "!==", "!==": "===", "==": "!=", "!=": "==" }[op];
    if (opposite) return ["BinaryExpression", expr[1], [expr[2][0], opposite], expr[3]];
  }
  return null;
}

function normalizeBinary(parts) {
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
  const reversed = { "<": ">", "<=": ">=" }[op];
  if (reversed) return ["BinaryExpression", right, [opNode[0], reversed], left];
  return ["BinaryExpression", left, opNode, right];
}

function normalizeConditional(test, consequent, alternate) {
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

function unwrapSingleStatement(node) {
  if (node?.[0] === "Block" && node.length === 4 && node[1]?.[0] === "{" && node[3]?.[0] === "}") {
    return node[2];
  }
  return node;
}

function normalizeBlockStatements(parts) {
  if (parts.length === 4 && parts[0]?.[0] === "{" && parts[3]?.[0] === "}") {
    const first = parts[1];
    const second = parts[2];
    let incVar = null;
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

function readParamNames(paramNode, code) {
  const names = [];
  function walk(node) {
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

function scriptShape(parser, source, wrap, options) {
  const code = wrap(source);
  function read(node, scope = new Map()) {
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
    const children = [];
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
          if (child.name === "VariableDefinition") return ["VariableDefinition", code.slice(child.from, child.to)];
          return read(child, nested);
        }).filter(Boolean);
        return [kind, ...parts];
      }
    }

    const parts = children.map(child => read(child, scope)).filter(Boolean);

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
      const args = parts[1].slice(2, -1).filter(a => a[0] !== ",");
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

function normalizeAngularExpr(expr, loopVar) {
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

function angularMarkupShape(source, canonicalHasButtonType = true) {
  let loopVar = null;
  const forMatch = /@for\s*\(\s*([A-Za-z_$][\w$]*)\s+of\s+/.exec(source);
  if (forMatch) loopVar = forMatch[1];

  const tokens = [];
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

export function isValidJsSyntax(source) {
  if (typeof source !== "string" || !source.trim()) return false;
  try {
    const tree = javascriptParser.parse(source);
    let hasError = false;
    tree.iterate({
      enter(node) {
        if (node.type.isError) { hasError = true; return false; }
      }
    });
    return !hasError;
  } catch {
    return false;
  }
}

// Report a differing checked token without disclosing the reference answer.
function scriptDifference(actual, expected) {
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
function checkScript(step, input) {
  const typed = step.kind === "angular";
  const template = typed && /^(?:<|@(?:if|else|for|empty|switch|defer|placeholder)\b)/.test(step.canonical);
  const canonicalHasButtonType = template && /<button\b[^>]*\btype\s*=/i.test(step.canonical);
  const options = { typed };
  const parser = typed ? typescriptParser : javascriptParser;
  const wrappers = typed ? [
    code => code, code => "class Exercise {\n" + code + "\n}",
    code => "const exercise = {\n" + code + "\n};", code => "const exercise = (" + code + ");",
    code => code + "\nclass Exercise {}"
  ] : [code => code];
  let expected, shape, actual;
  if (template) shape = source => angularMarkupShape(source, canonicalHasButtonType);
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

export function checkWebSnippet(step, input) {
  if (step.kind === "html" && step.canonical) return markupCheck(step, input);
  if (step.kind === "css") return cssCheck(step, input);
  if (step.kind === "js" || step.kind === "angular") return checkScript(step, input);
  return checkBuildAnswer(step, input, []);
}
