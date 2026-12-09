import { webLabs } from "./practice-web-content.js";
import { sqlLabs } from "./practice-sql-content.js";
import { csharpLabs } from "./practice-csharp-content.js";
import { combinedLabs } from "./practice-combined-content.js";

export const practiceTracks = {
  web: { name: ["الويب", "Web"], icon: "laptop", reward: "js" },
  sql: { name: ["قواعد البيانات", "Databases"], icon: "box", reward: "database" },
  csharp: { name: ["C#", "C#"], icon: "tools", reward: "csharp" },
  combined: { name: ["C# مع SQL", "C# + SQL"], icon: "sync", reward: "csharp" }
};

export const practiceLabs = [
  {
    id: "invitation", track: "web", href: "#build-page",
    title: ["ابنِ صفحة من الصفر", "Build a page from scratch"],
    goal: ["دعوة ورشة تستخدم HTML وCSS وJavaScript في صفحة واحدة.", "Build a workshop invitation using HTML, CSS, and JavaScript together."]
  },
  ...webLabs.map(lab => ({ ...lab, track: "web" })),
  ...sqlLabs.map(lab => ({ ...lab, track: "sql" })),
  ...csharpLabs.map(lab => ({ ...lab, track: "csharp" })),
  ...combinedLabs.map(lab => ({ ...lab, track: "combined" }))
];

export const practiceRoute = lab => lab.href || "#practice/" + lab.track + "/" + lab.id;
