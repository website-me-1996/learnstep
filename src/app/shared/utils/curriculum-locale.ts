export function lessonLocaleKey(source: string): string {
  let first = 2166136261;
  let second = 2246822507;
  const plain = source.replaceAll("`", "").replace(/\s+/g, " ").trim();
  for (const character of plain) {
    const code = character.codePointAt(0) ?? 0;
    first = Math.imul(first ^ code, 16777619) >>> 0;
    second = Math.imul(second ^ code, 3266489917) >>> 0;
  }
  return first.toString(16).padStart(8, "0") + second.toString(16).padStart(8, "0");
}
