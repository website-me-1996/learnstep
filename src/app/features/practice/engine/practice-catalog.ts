import { webLabs } from "../content/practice-web-content.ts";
import { sqlLabs } from "../content/practice-sql-content.ts";
import { csharpLabs } from "../content/practice-csharp-content.ts";
import { combinedLabs } from "../content/practice-combined-content.ts";
import { expandedWebLabs } from "../content/practice-expanded-web.ts";
import { expandedSqlLabs } from "../content/practice-expanded-sql.ts";
import { expandedCsharpLabs } from "../content/practice-expanded-csharp.ts";
import { expandedCombinedLabs } from "../content/practice-expanded-combined.ts";
import { angularLabs } from "../content/practice-angular-content.ts";
import { sqlPracticeVariants } from "../content/practice-sql-variants.ts";
import type { Output, Pair, Step } from "../lab-model.ts";

export interface LabWebConfig {
  js?: string;
  css?: string;
  html?: string;
  initialPreview?: boolean;
  interaction?: { selector: string; check: string };
}

export interface Lab {
  id: string;
  title: Pair;
  goal: Pair;
  track: string;
  topic: string;
  level: string;
  href?: string;
  steps: readonly Step[];
  web?: LabWebConfig;
  fixture?: { tables: Output[] };
  sketch?: Pair[];
}

export const practiceTracks: Record<string, { name: Pair; icon: string; reward: string }> = {
  web: { name: ["الويب", "Web"], icon: "laptop", reward: "js" },
  sql: { name: ["قواعد البيانات", "Databases"], icon: "box", reward: "database" },
  csharp: { name: ["C#", "C#"], icon: "tools", reward: "csharp" },
  combined: { name: ["C# مع SQL", "C# + SQL"], icon: "sync", reward: "csharp" },
  angular: { name: ["Angular", "Angular"], icon: "tile", reward: "angular" }
};

export const practiceLevels: Record<string, Pair> = {
  beginner: ["مبتدئ", "Beginner"],
  intermediate: ["متوسط", "Intermediate"],
  advanced: ["متقدم", "Advanced"]
};

export const practiceTopics: Record<string, Pair> = {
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

const originalMetadata: Readonly<Record<string, readonly [string, string]>> = {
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
  id: "invitation",
  href: "#build-page",
  topic: "web-project",
  level: "beginner",
  title: ["ابنِ صفحة من الصفر", "Build a page from scratch"] as Pair,
  goal: [
    "دعوة ورشة تستخدم HTML وCSS وJavaScript في صفحة واحدة.",
    "Build a workshop invitation using HTML, CSS, and JavaScript together."
  ] as Pair,
  steps: [] as readonly Step[]
};

const bank: Record<string, readonly Record<string, unknown>[]> = {
  web: [initialProject, ...webLabs, ...expandedWebLabs],
  sql: [...sqlLabs, ...expandedSqlLabs],
  csharp: [...csharpLabs, ...expandedCsharpLabs],
  combined: [...combinedLabs, ...expandedCombinedLabs],
  angular: angularLabs
};
const levelOrder = Object.keys(practiceLevels);
const variants = sqlPracticeVariants as Record<string, Record<string, unknown> | undefined>;

function withSqlVariants(lab: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(lab["steps"])) return lab;
  return {
    ...lab,
    steps: (lab["steps"] as Record<string, unknown>[]).map(step => {
      if (step["kind"] !== "sql") return step;
      const variant = variants[`${String(lab["id"])}/${String(step["id"])}`];
      if (!variant) return step;
      const baseCases = Array.isArray(step["cases"])
        ? [...(step["cases"] as Record<string, unknown>[])]
        : [{ rows: step["rows"] }];
      if (baseCases.length > 1) return step;
      const columns = baseCases[0]?.["columns"];
      baseCases.push(columns ? { ...variant, columns } : variant);
      return { ...step, cases: baseCases };
    })
  };
}

export const practiceLabs: readonly Lab[] = Object.entries(bank).flatMap(([track, labs]) =>
  labs
    .map(lab => {
      const id = String(lab["id"]);
      const [topic, level] = originalMetadata[id] || [String(lab["topic"]), String(lab["level"])];
      const enriched = track === "sql" ? withSqlVariants(lab) : lab;
      return { ...enriched, track, topic, level } as Lab;
    })
    .sort((left, right) => levelOrder.indexOf(left.level) - levelOrder.indexOf(right.level))
);

export const practiceRoute = (lab: Pick<Lab, "href" | "track" | "id">): string =>
  lab.href || `#practice/${lab.track}/${lab.id}`;
