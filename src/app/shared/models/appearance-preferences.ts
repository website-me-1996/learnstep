export const APPEARANCE_THEMES = [
  { id: "frosted-light", ar: "الضوء الزجاجي الحديث", en: "Frosted Light", color: "#EAF5F8", preview: "/assets/themes/frosted-light.jpg", stars: 0 },
  { id: "paper", ar: "الورق التحريري", en: "Editorial Paper", color: "#F7F3EA", preview: "/assets/themes/paper.jpg", stars: 0 },
  { id: "amber", ar: "العنبر الهندسي الهادئ", en: "Calm Amber", color: "#FDF6E9", preview: "/assets/themes/amber.jpg", stars: 0 },
  { id: "emerald-night", ar: "الزمرد الليلي الهادئ", en: "Emerald Night", color: "#0A1412", preview: "/assets/themes/emerald-night.jpg", stars: 3 },
  { id: "midnight-aurora", ar: "الشفق البنفسجي الليلي", en: "Midnight Aurora", color: "#0E0D1B", preview: "/assets/themes/midnight-aurora.jpg", stars: 8 },
  { id: "blueprint", ar: "المخطط الهندسي السماوي", en: "Sky Blueprint", color: "#F2F6FA", preview: "/assets/themes/blueprint.jpg", stars: 15 }
] as const;

export const APPEARANCE_FONTS = [
  { id: "cairo", ar: "Cairo", en: "Cairo", stars: 0 },
  { id: "noto", ar: "Noto Sans Arabic", en: "Noto Sans Arabic", stars: 0 },
  { id: "system", ar: "خط الجهاز", en: "System font", stars: 0 },
  { id: "plex", ar: "IBM Plex Arabic + Inter", en: "IBM Plex Arabic + Inter", stars: 6 },
  { id: "editorial", ar: "Amiri + Source Serif", en: "Amiri + Source Serif", stars: 15 }
] as const;

export type AppearanceTheme = typeof APPEARANCE_THEMES[number]["id"];
export type AppearanceFont = typeof APPEARANCE_FONTS[number]["id"];
export type UiLanguage = "ar" | "en";
export type TextSize = "small" | "normal" | "large" | "extra-large";
export type LineSpacing = "normal" | "roomy";

export interface AppearancePreferences {
  language: UiLanguage;
  theme: AppearanceTheme;
  font: AppearanceFont;
  size: TextSize;
  spacing: LineSpacing;
  sound: boolean;
}

export const DEFAULT_APPEARANCE_PREFERENCES: Readonly<AppearancePreferences> = Object.freeze({
  language: "ar",
  theme: "frosted-light",
  font: "cairo",
  size: "normal",
  spacing: "normal",
  sound: true
});

export type AppearanceSaveResult =
  | { ok: true; persisted: true }
  | { ok: false; error: "storage-unavailable" | "locked-option" };
