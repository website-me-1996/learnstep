import type { Tool } from "../../shared/models/project-tools";

// Only this fixed script receives a nonce. Never interpolate learner content into it.
const runtime = `(() => {
  const en = document.documentElement.lang === "en";
  const list = document.querySelector("#tasks");
  function removable(item) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = en ? "Remove" : "حذف";
    button.addEventListener("click", () => item.remove());
    item.append(" ", button);
  }
  if (list) Array.from(list.children).forEach(removable);
  for (const form of document.forms) {
    const output = form.querySelector("output");
    form.addEventListener("input", () => output.textContent = "");
    form.addEventListener("submit", event => {
      event.preventDefault();
      const fields = form.querySelectorAll("input,textarea");
      const value = fields[0].value.trim();
      if (!value && form.id !== "note") return;
      if (form.id === "calculator") {
        const total = fields[0].valueAsNumber + fields[1].valueAsNumber;
        output.textContent = Number.isFinite(total) ? String(total) : (en ? "Number too large" : "العدد كبير جدًا");
      } else if (form.id === "signup") {
        output.textContent = (en ? "Hello, " : "أهلًا، ") + value;
        form.reset();
      } else if (form.id === "todos") {
        if (list.children.length >= 60) {
          output.textContent = en ? "Remove a task first" : "احذف مهمة أولًا";
          return;
        }
        const item = document.createElement("li");
        item.dir = "auto";
        item.textContent = value;
        removable(item);
        list.append(item);
        form.reset();
      } else {
        output.textContent = value;
      }
    });
  }
})();`;

export function offlineTools(tools: readonly Tool[], english: boolean, tasks: string, note: string) {
  const t = (ar: string, en: string) => english ? en : ar;
  const form = (id: Tool, title: string, fields: string, action: string) =>
    tools.includes(id) ? `<form id="${id}" autocomplete="off"><h2>${title}</h2>${fields}<button>${action}</button><output aria-live="polite" dir="auto"></output></form>` : "";
  let html = form("message", t("بطاقة نتيجة", "Output panel"),
    `<label>${t("الرسالة", "Message")}<input maxlength="80" required></label>`, t("عرض", "Show"));
  html += form("calculator", t("آلة حاسبة", "Calculator"),
    `<label>${t("الرقم الأول","First number")}<input type="number" step="any" required value="2"></label>
    <label>${t("الرقم الثاني","Second number")}<input type="number" step="any" required value="3"></label>`, t("اجمع","Add"));
  html += form("signup", t("تجربة التسجيل","Sign-up demo"),
    `<label>${t("الاسم","Name")}<input maxlength="40" required></label>
    <label>${t("البريد الإلكتروني","Email")}<input type="email" required></label>`, t("جرّب","Test"));
  html += form("todos", t("المهام","Tasks"),
    `<ul id="tasks">${tasks}</ul><label>${t("مهمة جديدة","New task")}<input maxlength="80" required></label>`, t("إضافة","Add"));
  html += form("note", t("الملاحظات","Notes"),
    `<label>${t("النص","Text")}<textarea maxlength="500" dir="auto">${note}</textarea></label>`, t("عرض","Show"));
  if (!html) return { markup: "", policy: "" };
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const notice = t("للتجربة فقط. لا تُرسل البيانات وتُفقد التعديلات عند إعادة فتح الملف.",
    "Local demo. Nothing is sent. Changes are lost when you reopen the file.");
  return {
    markup: `<aside>${notice}</aside>${html}<script nonce="${nonce}">${runtime}</script>`,
    policy: `script-src 'nonce-${nonce}';`
  };
}
