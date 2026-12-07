const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const VALID_TYPES = new Set(["object", "array", "string", "boolean", "integer", "number", "null"]);
const TYPE_ALIASES = { int: "integer", float: "number", bool: "boolean" };
const ANNOTATIONS = new Set(["description", "title", "default", "examples", "example", "$schema", "$id", "$comment", "deprecated", "readOnly", "writeOnly"]);
const SCHEMA_KEYS = new Set(["type", "properties", "required", "additionalProperties", "items", "enum", "const", "minLength", "maxLength", "minItems", "maxItems", "minimum", "maximum"]);
const COUNTS = ["minLength", "maxLength", "minItems", "maxItems"];
const BAD_KEYS = new Set(["__proto__", "prototype", "constructor"]);

export const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
export const toolName = (value) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(value) && !BAD_KEYS.has(value);

export function publicUrl(value, base, callerOrigin) {
  const url = new URL(value, base);
  const localOnly = url.protocol === "http:" && LOOPBACK.has(url.hostname) &&
    callerOrigin && LOOPBACK.has(new URL(callerOrigin).hostname);
  if ((url.protocol !== "https:" && !localOnly) || url.username || url.password || url.hash) {
    throw new Error("يجب استخدام عنوان HTTPS عام دون بيانات دخول أو جزء مرجعي.");
  }
  return url;
}

export function networkAddress(value, base, callerOrigin) {
  const url = publicUrl(value, base, callerOrigin);
  const path = url.pathname.split("/");
  const name = decodeURIComponent(path.pop() || "");
  if (url.search || !toolName(name)) throw new Error("أدخل رابط الشبكة الذي ينتهي باسمها المنشور.");
  const directory = new URL(url);
  directory.pathname = path.join("/") + "/";
  return { url, name, directory };
}

export function compileSchema(schema, depth = 0) {
  if (!isRecord(schema) || depth > 8) throw new Error("مخطط معاملات الأداة غير مدعوم.");
  const jsonSchema = {};
  for (const [key, value] of Object.entries(schema)) {
    if (BAD_KEYS.has(key) || (!SCHEMA_KEYS.has(key) && !ANNOTATIONS.has(key) && !key.startsWith("x-"))) {
      throw new Error("يحتوي مخطط الأداة على قيد غير مدعوم.");
    }
    if (SCHEMA_KEYS.has(key)) jsonSchema[key] = value;
  }
  if (typeof schema.description === "string") jsonSchema.description = schema.description.slice(0, 1600);
  if (schema.type !== undefined) {
    const type = Object.hasOwn(TYPE_ALIASES, schema.type) ? TYPE_ALIASES[schema.type] : schema.type;
    if (!VALID_TYPES.has(type)) throw new Error("نوع معاملات الأداة غير مدعوم.");
    jsonSchema.type = type;
  }
  for (const key of COUNTS) {
    if (schema[key] !== undefined && (!Number.isSafeInteger(schema[key]) || schema[key] < 0)) {
      throw new Error("طول معاملات الأداة غير صالح.");
    }
  }
  for (const key of ["minimum", "maximum"]) {
    if (schema[key] !== undefined && !Number.isFinite(schema[key])) throw new Error("حد معاملات الأداة غير صالح.");
  }
  if (schema.enum !== undefined && (!Array.isArray(schema.enum) || !schema.enum.length || schema.enum.length > 64 ||
      schema.enum.some((value) => value !== null && typeof value === "object"))) throw new Error("قيم الأداة غير صالحة.");
  if (schema.const !== undefined && schema.const !== null && typeof schema.const === "object") {
    throw new Error("قيمة أداة ثابتة غير مدعومة.");
  }
  if (schema.properties !== undefined) {
    if (!isRecord(schema.properties) || Object.keys(schema.properties).length > 48) throw new Error("خصائص الأداة غير صالحة.");
    jsonSchema.properties = {};
    for (const [name, property] of Object.entries(schema.properties)) {
      if (BAD_KEYS.has(name) || name.length > 128) throw new Error("اسم خاصية الأداة غير صالح.");
      jsonSchema.properties[name] = compileSchema(property, depth + 1);
    }
  }
  if (schema.required !== undefined) {
    const properties = jsonSchema.properties || {};
    if (!Array.isArray(schema.required) || schema.required.some((key) => typeof key !== "string" || !Object.hasOwn(properties, key))) {
      throw new Error("خصائص الأداة المطلوبة غير صالحة.");
    }
  }
  if (schema.additionalProperties !== undefined && typeof schema.additionalProperties !== "boolean") {
    jsonSchema.additionalProperties = compileSchema(schema.additionalProperties, depth + 1);
  }
  if (schema.items !== undefined) jsonSchema.items = compileSchema(schema.items, depth + 1);
  return jsonSchema;
}

export function matchesSchema(value, schema) {
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (Object.hasOwn(schema, "const") && schema.const !== value) return false;
  switch (schema.type) {
    case "object": if (!isRecord(value)) return false; break;
    case "array": if (!Array.isArray(value)) return false; break;
    case "number": if (!Number.isFinite(value)) return false; break;
    case "integer": if (!Number.isSafeInteger(value)) return false; break;
    case "null": if (value !== null) return false; break;
    case "string":
    case "boolean": if (typeof value !== schema.type) return false;
  }
  if (isRecord(value)) {
    const properties = schema.properties || {};
    if (schema.required?.some((key) => !Object.hasOwn(value, key))) return false;
    return Object.entries(value).every(([key, item]) => {
      if (BAD_KEYS.has(key)) return false;
      if (Object.hasOwn(properties, key)) return matchesSchema(item, properties[key]);
      return schema.additionalProperties !== false &&
        (!isRecord(schema.additionalProperties) || matchesSchema(item, schema.additionalProperties));
    });
  }
  if (Array.isArray(value)) {
    return !(value.length < schema.minItems || value.length > schema.maxItems) &&
      (!schema.items || value.every((item) => matchesSchema(item, schema.items)));
  }
  if (typeof value === "string") {
    const length = [...value].length;
    return !(length < schema.minLength || length > schema.maxLength);
  }
  if (typeof value === "number") return !(value < schema.minimum || value > schema.maximum);
  return true;
}

export function parsePublicJson(text, label) {
  let value;
  try { value = JSON.parse(text); } catch { throw new Error(`لم يرسل ${label} ملف JSON صالحًا.`); }
  if (!isRecord(value)) throw new Error(`تنسيق ملف ${label} غير صالح.`);
  return value;
}

export async function* responseChunks(response, maxBytes) {
  const contentLength = Number(response.headers.get("Content-Length"));
  if (contentLength > maxBytes) throw new Error("تجاوز حجم الاستجابة الحد المسموح.");
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error("تجاوز حجم الاستجابة الحد المسموح.");
      yield decoder.decode(value, { stream: true });
    }
    yield decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function responseText(response, maxBytes) {
  let text = "";
  for await (const chunk of responseChunks(response, maxBytes)) text += chunk;
  return text;
}

export async function* ssePayloads(response, maxBytes) {
  let buffer = "";
  const consume = (event) => event.split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
  for await (const chunk of responseChunks(response, maxBytes)) {
    buffer += chunk;
    let boundary = /\r?\n\r?\n/.exec(buffer);
    while (boundary) {
      const payload = consume(buffer.slice(0, boundary.index));
      if (payload) yield payload;
      buffer = buffer.slice(boundary.index + boundary[0].length);
      boundary = /\r?\n\r?\n/.exec(buffer);
    }
  }
  if (buffer) {
    const payload = consume(buffer);
    if (payload) yield payload;
  }
}
