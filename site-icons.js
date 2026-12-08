const paths = {
  activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/><rect x="2" y="2" width="20" height="20" rx="5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.9l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.9-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.08a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.9.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.9 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.08a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.9l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.9.34 1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.08a1.7 1.7 0 0 0 1.1 1.55 1.7 1.7 0 0 0 1.9-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.9 1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.08a1.7 1.7 0 0 0-1.52 1Z"/>',
  star: '<path d="m12 3 2.8 5.8 6.4.9-4.6 4.6 1.1 6.4-5.7-3-5.7 3 1.1-6.4L2.8 9.7l6.4-.9L12 3Z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  external: '<path d="M13 4h7v7m0-7-9 9M20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.5-3.3 1.5 1.5 0 0 1 1.1-2.5H18a3 3 0 0 0 3-3c0-5.1-4-9.2-9-9.2Z"/><path d="M7 10h.01M10 7h.01M15 7h.01M18 10h.01" stroke-width="3"/>',
  type: '<path d="M4 5h16M12 5v14m-4 0h8M4 5v3m16-3v3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18Z"/>',
  brain: '<path d="M12 18V6a3 3 0 0 0-6-.6 4 4 0 0 0-2 7 4 4 0 0 0 3 6.4c.1 3.2 5 3.2 5-.8Zm0-12a3 3 0 0 1 6-.6 4 4 0 0 1 2 7 4 4 0 0 1-3 6.4c-.1 3.2-5 3.2-5-.8M8 8c0 1.6 1.2 3 4 3m4-3c0 1.6-1.2 3-4 3M5 13h2a2 2 0 0 1 2 2m10-2h-2a2 2 0 0 0-2 2"/>',
  person: '<circle cx="12" cy="8" r="3.2"/><path d="M5 20v-1.4a6.8 6.8 0 0 1 6.8-6.8h.4a6.8 6.8 0 0 1 6.8 6.8V20"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  sync: '<path d="M20 8a8.5 8.5 0 0 0-14-3L3 8m0-5v5h5m-4 8a8.5 8.5 0 0 0 14 3l3-3m0 5v-5h-5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  sound: '<path d="M11 5 6 9H3v6h3l5 4V5Zm5 4a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  play: '<path d="m8 5 12 7-12 7V5Z"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  lab: '<path d="M9 3h6m-5 0v7L5 18a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3m-6 12h8"/>',
  pin: '<path d="m8 4 8 0-1 6 3 3v2H6v-2l3-3-1-6Zm4 11v6"/>',
  bolt: '<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>',
  spark: '<path d="M12 2c.8 6 3.7 9 10 10-6.3 1-9.2 4-10 10-1-6-3.7-9-10-10 6.3-1 9-4 10-10Z"/>',
  leaf: '<path d="M5 19c0-10 4-13 14-14 0 9-4 14-10 14H5Zm0 0 9-9"/>',
  sprout: '<path d="M12 21v-9C12 7 16 4 21 4c0 5-3 8-9 8 0-4-3-6-8-6 0 5 3 8 8 8"/>',
  bulb: '<path d="M9 20h6m-5 2h4m-6-5v-2a6 6 0 1 1 8 0v2H8Z"/>',
  hammer: '<path d="m13 5 4-2 4 4-2 4-2-2-9 10a1.5 1.5 0 0 1-2-2L16 7l-3-2Z"/>',
  party: '<path d="m4 20 4-11 7 7-11 4Zm8-13 1-3m4 4 3-2m-2 6h3M6 7l1-3m10 13 3 1"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16m8-16v16M3 9h5m8 0h5M3 15h5m8 0h5"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 5 5"/>',
  save: '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 3v6h8V3m-9 18v-7h10v7"/>',
  flame: '<path d="M12 2c2 4 2 6 5 8 2 2 3 4 2 7a7.5 7.5 0 0 1-14-5c.4-2 1.6-4 3.5-5 .1 2 .8 3.3 2 4C13 8 13.2 5.5 12 2Z"/>',
  pen: '<path d="m4 20 4-.5L20 7l-4-4L4 15.5 4 20Zm10-15 4 4"/>',
  return: '<path d="M9 6 4 11l5 5m-5-5h10a5 5 0 0 1 5 5v2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5 5-3Z"/>',
  trophy: '<path d="M8 4h8v7a4 4 0 0 1-8 0V4Zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v5m-4 0h8"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  education: '<path d="m2 9 10-5 10 5-10 5L2 9Zm5 3v5c2 2 8 2 10 0v-5m4-2v6"/>',
  box: '<path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10m-4-16 9 4"/>',
  rocket: '<path d="M7 15c0-5 5-11 13-12-1 8-7 13-12 13L7 15Zm1-6-4 2-1 5 4-1m8 1-2 4-5 1 1-4m5-9h.01"/>',
  broadcast: '<path d="M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M12 12h.01"/>',
  book: '<path d="M5 5a2 2 0 0 1 2-2h13v18H7a2 2 0 0 1-2-2V5Zm0 13h15M9 7h7m-7 4h7"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6m-6 4h6"/>',
  laptop: '<path d="M5 17V5h14v12M3 17h18v3H3v-3Z"/>',
  eye: '<path d="M2 12s3-6 10-6 10 6 10 6-3 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  tag: '<path d="M3 4h8l10 10-7 7L3 10V4Zm4 4h.01"/>',
  building: '<path d="m3 8 9-5 9 5H3Zm2 3v7m5-7v7m4-7v7m5-7v7M3 21h18"/>',
  ticket: '<path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V7Zm11 2v2m0 2v2m0 2v1"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M10 2h4m-2 3V2m0 7v4l3 2"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01m4 0h.01m4 0h.01m4 0h.01m-12 4h.01m4 0h8"/>',
  tools: '<path d="M14 6a5 5 0 0 0-6 6l-5 5 4 4 5-5a5 5 0 0 0 6-6l-3 3-3-3 2-4Z"/>',
  traffic: '<rect x="7" y="2" width="10" height="20" rx="4"/><path d="M12 6h.01m0 6h.01m0 6h.01" stroke-width="3"/>',
  tile: '<rect x="4" y="4" width="16" height="16" rx="3"/>'
};

const glyphs = Object.freeze({
  "🧪": "lab", "📌": "pin", "🌿": "leaf", "⚡": "bolt", "✨": "spark", "🌱": "sprout", "💡": "bulb",
  "▶": "play", "Ⅱ": "pause", "🔮": "compass", "🔨": "hammer", "🎉": "party", "🎬": "film", "❌": "close",
  "🔍": "search", "💾": "save", "★": "star", "🔥": "flame", "✍": "pen", "↩": "return", "🧭": "compass",
  "🏆": "trophy", "🎯": "target", "🎓": "education", "⭐": "star", "✅": "check", "✓": "check", "☑": "check",
  "🟦": "tile", "🛠": "tools", "🚦": "traffic", "🚀": "rocket", "📦": "box", "📡": "broadcast", "📘": "book",
  "📋": "clipboard", "💻": "laptop", "👁": "eye", "🏷": "tag", "🏛": "building", "🎨": "palette", "🎟": "ticket",
  "🌐": "globe", "✳": "spark", "✦": "spark", "✎": "pen", "⚙": "settings", "♫": "sound", "⏱": "timer",
  "⌨": "keyboard", "↗": "external"
});
const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const single = `${Object.keys(glyphs).map(escapePattern).join("|")}|\\p{Emoji_Presentation}(?:\\p{Emoji_Modifier})?`;
const glyphPattern = new RegExp(`(?:${single})[\\uFE0E\\uFE0F]?(?:\\u200d(?:${single})[\\uFE0E\\uFE0F]?)*`, "gu");
const svgNS = "http://www.w3.org/2000/svg";

export function siteIcon(name, inline = false) {
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", inline ? "site-icon site-icon-inline" : "site-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("stroke-linecap", "round");
  svg.innerHTML = Object.hasOwn(paths, name) ? paths[name] : paths.spark;
  return svg;
}

export function glyphsIn(value) {
  return [...value.matchAll(glyphPattern)];
}

export function stripGlyphs(value) {
  return value.replace(glyphPattern, "");
}

export function iconForGlyph(glyph) {
  return siteIcon(glyphs[glyph.replace(/[\uFE0E\uFE0F]/g, "")] || "spark", true);
}
