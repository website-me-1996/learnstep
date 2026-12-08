export const themes = Object.freeze([
  { id: "classic", ar: "الأخضر الأصلي", en: "Classic green", color: "#14201a", stars: 0 },
  { id: "emerald", ar: "أخضر زجاجي", en: "Emerald glass", color: "#061b14", stars: 0 },
  { id: "ocean", ar: "أزرق ليلي", en: "Midnight blue", color: "#0b1422", stars: 0 },
  { id: "violet", ar: "بنفسجي هادئ", en: "Soft violet", color: "#161121", stars: 5 },
  { id: "paper", ar: "ورق فاتح", en: "Light paper", color: "#f5f3ee", stars: 12 },
  { id: "graphite", ar: "جرافيت عالي التباين", en: "High-contrast graphite", color: "#101113", stars: 20 }
]);

export const fonts = Object.freeze([
  { id: "cairo", ar: "Cairo", en: "Cairo", stars: 0 },
  { id: "noto", ar: "Noto Sans Arabic", en: "Noto Sans Arabic", stars: 0 },
  { id: "system", ar: "خط الجهاز", en: "System font", stars: 0 },
  { id: "plex", ar: "IBM Plex Arabic + Inter", en: "IBM Plex Arabic + Inter", stars: 6 },
  { id: "editorial", ar: "Amiri + Source Serif", en: "Amiri + Source Serif", stars: 15 }
]);

export function appearanceOption(kind, id) {
  const options = kind === "theme" ? themes : kind === "font" ? fonts : [];
  return options.find(option => option.id === id);
}

export function canUseAppearance(kind, id, stars) {
  const option = appearanceOption(kind, id);
  return Boolean(option && option.stars <= stars);
}
