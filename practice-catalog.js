import { webLabs } from "./practice-web-content.js";
import { sqlLabs } from "./practice-sql-content.js";
import { csharpLabs } from "./practice-csharp-content.js";
import { combinedLabs } from "./practice-combined-content.js";
import { expandedWebLabs } from "./practice-expanded-web.js";
import { expandedSqlLabs } from "./practice-expanded-sql.js";
import { expandedCsharpLabs } from "./practice-expanded-csharp.js";
import { expandedCombinedLabs } from "./practice-expanded-combined.js";
import { angularLabs } from "./practice-angular-content.js";
import { sqlPracticeVariants } from "./practice-sql-variants.js";

export const practiceTracks = {
  web: { name: ["الويب", "Web"], icon: "laptop", reward: "js" },
  sql: { name: ["قواعد البيانات", "Databases"], icon: "box", reward: "database" },
  csharp: { name: ["C#", "C#"], icon: "tools", reward: "csharp" },
  combined: { name: ["C# مع SQL", "C# + SQL"], icon: "sync", reward: "csharp" },
  angular: { name: ["Angular", "Angular"], icon: "tile", reward: "angular" }
};

export const practiceLevels = {
  beginner: ["مبتدئ", "Beginner"],
  intermediate: ["متوسط", "Intermediate"],
  advanced: ["متقدم", "Advanced"]
};

export const practiceTopics = {
  "web-project": ["صفحة كاملة", "Web page project"],
  html: ["HTML", "HTML"],
  css: ["CSS", "CSS"],
  javascript: ["JavaScript", "JavaScript"],
  "sql-select": ["الاختيار والترتيب", "Selection and sorting"],
  "sql-filter": ["تصفية الصفوف", "Filtering"],
  "sql-summary": ["التجميع والتلخيص", "Grouping and summaries"],
  "sql-relations": ["العلاقات وJOIN", "Relationships and JOIN"],
  "sql-schema": ["هيكل قاعدة البيانات", "Schema design"],
  "sql-write": ["إضافة وتعديل وحذف", "Insert, update, and delete"],
  "sql-analysis": ["الاستعلامات التحليلية", "Analytic queries"],
  "csharp-values": ["القيم والعمليات", "Values and expressions"],
  "csharp-decisions": ["الشروط والمدخلات", "Conditions and inputs"],
  "csharp-loops": ["الحلقات", "Loops"],
  "csharp-collections": ["المصفوفات والمجموعات", "Arrays and collections"],
  "csharp-models": ["الدوال والكائنات", "Methods and objects"],
  "csharp-linq": ["LINQ", "LINQ"],
  "csharp-algorithms": ["الخوارزميات والهياكل", "Algorithms and data structures"],
  "combined-input": ["مدخلات ووسائط SQL", "Inputs and SQL parameters"],
  "combined-relations": ["ربط وعرض السجلات", "Relate and display records"],
  "combined-writes": ["كتابة وتعديل البيانات", "Write and modify data"],
  "combined-reports": ["التقارير والتحليل", "Reports and analysis"],
  "angular-types": ["أنواع TypeScript", "TypeScript types"],
  "angular-models": ["نمذجة البيانات", "Data modeling"],
  "angular-components": ["المكوّنات", "Components"],
  "angular-bindings": ["ربط القالب والأحداث", "Template and event bindings"],
  "angular-control": ["شروط العرض والقوائم", "Control flow and lists"],
  "angular-signals": ["Signals", "Signals"],
  "angular-communication": ["تواصل المكوّنات", "Component communication"],
  "angular-services": ["الخدمات وHTTP", "Services and HTTP"],
  "angular-routing": ["المسارات", "Routing"],
  "angular-forms": ["النماذج", "Forms"]
};

const originalMetadata = {
  "reading-card": ["html", "beginner"],
  "responsive-shelf": ["css", "intermediate"],
  "form-label": ["html", "beginner"],
  faq: ["javascript", "intermediate"],
  "ticket-total": ["javascript", "intermediate"],
  "student-filter": ["sql-filter", "beginner"],
  "student-departments": ["sql-relations", "intermediate"],
  "unassigned-students": ["sql-relations", "intermediate"],
  "book-search": ["sql-filter", "beginner"],
  "department-count": ["sql-summary", "intermediate"],
  "library-loans": ["sql-schema", "advanced"],
  "stock-update": ["sql-write", "intermediate"],
  "ticket-receipt": ["csharp-values", "beginner"],
  "passing-score": ["csharp-decisions", "beginner"],
  "score-loop": ["csharp-loops", "intermediate"],
  "array-positions": ["csharp-collections", "intermediate"],
  "guest-list": ["csharp-collections", "intermediate"],
  "delivery-method": ["csharp-models", "intermediate"],
  "wallet-object": ["csharp-models", "intermediate"],
  "department-directory": ["combined-relations", "intermediate"],
  "library-stock-lookup": ["combined-input", "beginner"],
  "workshop-registration": ["combined-writes", "intermediate"],
  "sales-by-branch": ["combined-reports", "advanced"]
};

const initialProject = {
  id: "invitation", href: "#build-page", topic: "web-project", level: "beginner",
  title: ["ابنِ صفحة من الصفر", "Build a page from scratch"],
  goal: ["دعوة ورشة تستخدم HTML وCSS وJavaScript في صفحة واحدة.", "Build a workshop invitation using HTML, CSS, and JavaScript together."]
};
const bank = {
  web: [initialProject, ...webLabs, ...expandedWebLabs],
  sql: [...sqlLabs, ...expandedSqlLabs],
  csharp: [...csharpLabs, ...expandedCsharpLabs],
  combined: [...combinedLabs, ...expandedCombinedLabs],
  angular: angularLabs
};
const levelOrder = Object.keys(practiceLevels);

function withSqlVariants(lab) {
  if (!Array.isArray(lab.steps)) return lab;
  return {
    ...lab,
    steps: lab.steps.map(step => {
      if (step.kind !== "sql") return step;
      const variant = sqlPracticeVariants[lab.id + "/" + step.id];
      if (!variant) return step;
      const baseCases = step.cases ? [...step.cases] : [{ rows: step.rows }];
      if (baseCases.length > 1) return step;
      const columns = baseCases[0]?.columns;
      baseCases.push(columns ? { ...variant, columns } : variant);
      return { ...step, cases: baseCases };
    })
  };
}

export const practiceLabs = Object.entries(bank).flatMap(([track, labs]) => labs.map(lab => {
  const [topic, level] = originalMetadata[lab.id] || [lab.topic, lab.level];
  const enriched = track === "sql" ? withSqlVariants(lab) : lab;
  return { ...enriched, track, topic, level };
}).sort((left, right) => levelOrder.indexOf(left.level) - levelOrder.indexOf(right.level)));

export const practiceRoute = lab => lab.href || "#practice/" + lab.track + "/" + lab.id;
