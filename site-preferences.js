export const preferencesKey = "learnstep-preferences-v1";
export const defaultPreferences = Object.freeze({
  language: "ar", theme: "classic", font: "cairo", size: "normal", spacing: "normal", sound: true
});
const allowed = {
  language: ["ar", "en"],
  theme: ["classic", "emerald", "ocean", "violet"],
  font: ["cairo", "noto", "system"],
  size: ["small", "normal", "large", "extra-large"],
  spacing: ["normal", "roomy"]
};
const themeColor = { classic: "#14201a", emerald: "#04160f", ocean: "#0b1422", violet: "#161121" };

export function normalizePreferences(value) {
  const normalized = { ...defaultPreferences };
  for (const [key, choices] of Object.entries(allowed)) {
    if (choices.includes(value?.[key])) normalized[key] = value[key];
  }
  if (typeof value?.sound === "boolean") normalized.sound = value.sound;
  return normalized;
}

export function createPreferences(storage) {
  let value = { ...defaultPreferences };
  try { value = normalizePreferences(JSON.parse(storage?.getItem(preferencesKey) || "null")); } catch {}
  return {
    get: () => ({ ...value }),
    set(input) {
      value = normalizePreferences({ ...value, ...input });
      try { storage?.setItem(preferencesKey, JSON.stringify(value)); return !!storage; }
      catch { return false; }
    }
  };
}

let storage;
try { storage = globalThis.localStorage; } catch {}
export const sitePreferences = createPreferences(storage);

export function applySitePreferences(value) {
  const root = document.documentElement;
  root.lang = value.language;
  root.dir = value.language === "en" ? "ltr" : "rtl";
  root.dataset.theme = value.theme;
  root.dataset.siteFont = value.font;
  root.dataset.siteSize = value.size;
  root.dataset.siteSpacing = value.spacing;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor[value.theme]);
}

export function uiText(arabic, english) {
  return globalThis.document?.documentElement?.lang === "en" ? english : arabic;
}

export function uiNumber(value) {
  return new Intl.NumberFormat(uiText("ar-EG", "en-US")).format(value);
}
