import { appearanceOption, canUseAppearance, fonts, themes } from "./appearance-options.js";

export const preferencesKey = "learnstep-preferences-v1";
export const defaultPreferences = Object.freeze({
  language: "ar", theme: "classic", font: "cairo", size: "normal", spacing: "normal", sound: true
});
const allowed = {
  language: ["ar", "en"],
  theme: themes.map(option => option.id),
  font: fonts.map(option => option.id),
  size: ["small", "normal", "large", "extra-large"],
  spacing: ["normal", "roomy"]
};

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

export function effectiveAppearance(value, stars = 0) {
  const normalized = normalizePreferences(value);
  for (const kind of ["theme", "font"]) {
    if (!canUseAppearance(kind, normalized[kind], stars)) normalized[kind] = defaultPreferences[kind];
  }
  return normalized;
}

export function applySitePreferences(preferences, stars = 0) {
  const value = effectiveAppearance(preferences, stars);
  const root = document.documentElement;
  root.lang = value.language;
  root.dir = value.language === "en" ? "ltr" : "rtl";
  root.dataset.theme = value.theme;
  root.dataset.siteFont = value.font;
  root.dataset.siteSize = value.size;
  root.dataset.siteSpacing = value.spacing;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", appearanceOption("theme", value.theme).color);
  return value;
}

export function uiText(arabic, english) {
  return globalThis.document?.documentElement?.lang === "en" ? english : arabic;
}

export function uiNumber(value) {
  return new Intl.NumberFormat(uiText("ar-EG", "en-US")).format(value);
}
