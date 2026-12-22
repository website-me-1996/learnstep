// Bounded models of the collection operations used by the lessons.
// The native .NET suite checks these observable results against the library.

export interface CollectionDescription {
  name: string;
  args: string[];
  index?: string[];
  iteratorType?: string;
}

export interface CollectionSignature {
  argumentTypes: string[];
  resultType: string;
}

export type CollectionFail = (message: string, code?: string) => never;

interface CollectionMethodDef {
  argumentTypes: (number | string)[];
  resultType: number | string;
  apply: (state: CollectionState, args: unknown[], ensureRoom: () => void, fail: CollectionFail) => unknown;
}

interface CollectionModelDef {
  arity: number;
  create: () => unknown[] | Map<unknown, unknown> | Set<unknown>;
  index?: [number | string, number | string];
  iteration?: "forward" | "reverse";
  methods: Record<string, CollectionMethodDef>;
}

export interface CollectionState {
  name: string;
  items: unknown[] | Map<unknown, unknown> | Set<unknown>;
  revision: number;
}

const primitive = new Set<string>(["int", "string", "bool", "char"]);
const method = (
  argumentTypes: (number | string)[],
  resultType: number | string,
  apply: CollectionMethodDef["apply"]
): CollectionMethodDef => ({ argumentTypes, resultType, apply });

const append: CollectionMethodDef["apply"] = (state, [value], ensureRoom) => {
  ensureRoom();
  (state.items as unknown[]).push(value);
};
const prepend: CollectionMethodDef["apply"] = (state, [value], ensureRoom) => {
  ensureRoom();
  (state.items as unknown[]).unshift(value);
};
const take = (operation: "read" | "remove", end: 0 | -1): CollectionMethodDef =>
  method([], 0, (state, _args, _allowAdd, fail) => {
    const arr = state.items as unknown[];
    if (!arr.length) fail("المجموعة فارغة. افحص Count قبل أخذ عنصر.");
    return operation === "read" ? arr.at(end) : end === 0 ? arr.shift() : arr.pop();
  });
const contains: CollectionMethodDef["apply"] = (state, [value]) => (state.items as unknown[]).includes(value);

function checkedIndex(items: unknown[], index: number, fail: CollectionFail): number {
  if (index < 0 || index >= items.length) {
    fail(`الفهرس ${index} خارج عدد العناصر ${items.length}.`);
  }
  return index;
}

function addKey(state: CollectionState, [key, value]: unknown[], ensureRoom: () => void, fail: CollectionFail): void {
  const map = state.items as Map<unknown, unknown>;
  if (map.has(key)) fail("المفتاح موجود بالفعل. استخدم الفهرسة لتحديثه.");
  ensureRoom();
  map.set(key, value);
}

function markSeen(state: CollectionState, [value]: unknown[], ensureRoom: () => void): boolean {
  const set = state.items as Set<unknown>;
  if (set.has(value)) return false;
  ensureRoom();
  set.add(value);
  return true;
}

const models = new Map<string, CollectionModelDef>([
  [
    "List",
    {
      arity: 1,
      create: () => [],
      index: ["int", 0],
      iteration: "forward",
      methods: {
        Add: method([0], "void", append),
        Contains: method([0], "bool", contains),
        RemoveAt: method(["int"], "void", (state, [index], _allowAdd, fail) => {
          const arr = state.items as unknown[];
          arr.splice(checkedIndex(arr, index as number, fail), 1);
        })
      }
    }
  ],
  [
    "Stack",
    {
      arity: 1,
      create: () => [],
      iteration: "reverse",
      methods: { Push: method([0], "void", append), Pop: take("remove", -1), Peek: take("read", -1) }
    }
  ],
  [
    "Queue",
    {
      arity: 1,
      create: () => [],
      iteration: "forward",
      methods: { Enqueue: method([0], "void", append), Dequeue: take("remove", 0), Peek: take("read", 0) }
    }
  ],
  [
    "LinkedList",
    {
      arity: 1,
      create: () => [],
      iteration: "forward",
      // The lessons use AddFirst/AddLast as statements. Node-returning expressions are outside this subset.
      methods: {
        AddFirst: method([0], "void", prepend),
        AddLast: method([0], "void", append),
        RemoveFirst: method([], "void", (state, _args, _allowAdd, fail) => {
          const arr = state.items as unknown[];
          if (!arr.length) fail("القائمة فارغة. افحص Count قبل الحذف.");
          arr.shift();
        })
      }
    }
  ],
  [
    "Dictionary",
    {
      arity: 2,
      create: () => new Map(),
      index: [0, 1],
      methods: {
        Add: method([0, 1], "void", addKey),
        ContainsKey: method([0], "bool", (state, [key]) => (state.items as Map<unknown, unknown>).has(key))
      }
    }
  ],
  [
    "HashSet",
    {
      arity: 1,
      create: () => new Set(),
      methods: {
        Add: method([0], "bool", markSeen),
        Contains: method([0], "bool", (state, [item]) => (state.items as Set<unknown>).has(item))
      }
    }
  ]
]);

export const collectionArity = (name: string): number => models.get(name)?.arity ?? 0;

export function describeCollection(type: string | null | undefined): CollectionDescription | null {
  const match = /^(\w+)<([^<>]+)>\??$/.exec(type ?? "");
  if (!match) return null;
  const [, name, argumentsText] = match;
  const model = models.get(name);
  const args = argumentsText.split(",");
  if (!model || model.arity !== args.length || !args.every(item => primitive.has(item))) return null;
  const replace = (t: number | string): string => (typeof t === "number" ? args[t] : t);
  return {
    name,
    args,
    index: model.index?.map(replace),
    iteratorType: model.iteration ? args[0] : undefined
  };
}

export function collectionSignature(description: CollectionDescription, name: string): CollectionSignature | null {
  const operations = models.get(description.name)?.methods;
  if (!operations || !Object.hasOwn(operations, name)) return null;
  const { argumentTypes, resultType } = operations[name];
  const replace = (t: number | string): string => (typeof t === "number" ? description.args[t] : t);
  return { argumentTypes: argumentTypes.map(replace), resultType: replace(resultType) };
}

export function makeCollection(description: CollectionDescription): CollectionState {
  const model = models.get(description.name)!;
  return { name: description.name, items: model.create(), revision: 0 };
}

export const collectionCount = (state: CollectionState): number =>
  Array.isArray(state.items) ? state.items.length : state.items.size;

export const collectionSnapshot = (state: CollectionState): unknown[] => [...state.items];

export function collectionIteration(state: CollectionState): unknown[] {
  const items = collectionSnapshot(state);
  return models.get(state.name)?.iteration === "reverse" ? items.reverse() : items;
}

function room(state: CollectionState, limit: number, fail: CollectionFail): void {
  if (collectionCount(state) >= limit) fail("وصلت المجموعة إلى حدود المحاكي التعليمي.", "limit");
}

export function applyCollectionMethod(
  state: CollectionState,
  name: string,
  args: unknown[],
  limit: number,
  fail: CollectionFail
): { value: unknown; previousCount: number; count: number } {
  const previousCount = collectionCount(state);
  const operation = models.get(state.name)!.methods[name];
  const value = operation.apply(state, args, () => room(state, limit, fail), fail);
  const count = collectionCount(state);
  if (count !== previousCount) state.revision++;
  return { value, previousCount, count };
}

export function readCollectionIndex(state: CollectionState, index: unknown, fail: CollectionFail): unknown {
  if (state.name === "List") {
    const arr = state.items as unknown[];
    return arr[checkedIndex(arr, index as number, fail)];
  }
  const map = state.items as Map<unknown, unknown>;
  if (!map.has(index)) fail("المفتاح غير موجود. افحصه باستخدام ContainsKey أولًا.");
  return map.get(index);
}

export function writeCollectionIndex(
  state: CollectionState,
  index: unknown,
  value: unknown,
  limit: number,
  fail: CollectionFail
): unknown {
  if (state.name === "List") {
    const arr = state.items as unknown[];
    const slot = checkedIndex(arr, index as number, fail);
    const previous = arr[slot];
    arr[slot] = value;
    state.revision++;
    return previous;
  }
  const map = state.items as Map<unknown, unknown>;
  const previous = map.get(index);
  if (!map.has(index)) {
    room(state, limit, fail);
    state.revision++;
  }
  map.set(index, value);
  return previous;
}
