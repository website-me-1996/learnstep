export const APPEARANCE_THEMES = [
  { id: "studio", ar: "ستوديو سماوي", en: "Sky Studio", color: "#F1F7FC", stars: 0 },
  { id: "classic", ar: "الأخضر الأصلي", en: "Classic green", color: "#14201a", stars: 0 },
  { id: "emerald", ar: "أخضر زجاجي", en: "Emerald glass", color: "#061b14", stars: 0 },
  { id: "ocean", ar: "أزرق ليلي", en: "Midnight blue", color: "#0b1422", stars: 0 },
  { id: "violet", ar: "بنفسجي هادئ", en: "Soft violet", color: "#161121", stars: 5 },
  { id: "paper", ar: "ستوديو دافئ", en: "Warm Studio", color: "#F7F5F0", stars: 12 },
  { id: "graphite", ar: "جرافيت عالي التباين", en: "High-contrast graphite", color: "#101113", stars: 20 },
  { id: "amber", ar: "كهرماني إبداعي", en: "Amber Creative", color: "#FFF7E9", stars: 30 }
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
  theme: "studio",
  font: "cairo",
  size: "normal",
  spacing: "normal",
  sound: true
});

export type AppearanceSaveResult =
  | { ok: true; persisted: true }
  | { ok: false; error: "storage-unavailable" | "locked-option" };
