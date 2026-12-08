export const lessonTracks = ["html", "css", "js", "database", "angular", "csharp"];

export function lessonLocaleKey(source) {
  let first = 2166136261;
  let second = 2246822507;
  const plain = source.replaceAll("`", "").replace(/\s+/g, " ").trim();
  for (const character of plain) {
    const code = character.codePointAt(0);
    first = Math.imul(first ^ code, 16777619) >>> 0;
    second = Math.imul(second ^ code, 3266489917) >>> 0;
  }
  return first.toString(16).padStart(8, "0") + second.toString(16).padStart(8, "0");
}

export function createCurriculumLocale(fetcher = globalThis.fetch) {
  const packs = new Map();
  const pending = new Map();
  return {
    has: track => packs.has(track),
    load(track) {
      if (!lessonTracks.includes(track) && track !== "interface") return Promise.resolve();
      if (packs.has(track)) return Promise.resolve();
      if (!pending.has(track)) {
        const loading = fetcher(`/i18n/en/${track}.json`).then(async response => {
          if (!response.ok) throw new Error("English curriculum unavailable");
          const pack = await response.json();
          if (pack.version !== 1 || !pack.strings || typeof pack.strings !== "object") throw new Error("Invalid curriculum pack");
          packs.set(track, pack.strings);
        }).finally(() => pending.delete(track));
        pending.set(track, loading);
      }
      return pending.get(track);
    },
    translate(source) {
      if (!/\p{Script=Arabic}/u.test(source)) return null;
      const key = lessonLocaleKey(source);
      for (const pack of packs.values()) {
        const match = pack[key];
        if (typeof match === "string" && match.trim() !== source.trim()) return match;
      }
      return null;
    }
  };
}
