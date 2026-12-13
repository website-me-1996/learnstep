import { answerIssue } from "./angular-answer.js";
window.angularAnswerIssue = answerIssue;
import "./learning-shell.css";

const views = new Map(
  Array.from(document.querySelectorAll("[data-learning-view]"), (section) => [section.id, section])
);
const nav = Array.from(document.querySelectorAll("[data-nav-view]"));
const lessonsLink = nav.find((link) => link.dataset.navView === "lesson");
const utilities = document.getElementById("learningUtilities");
const settingsLink = document.getElementById("siteSettingsLink");
const breadcrumb = document.getElementById("viewBreadcrumb");
const lessonTracks = new Set(["angular", "csharp"]);
let activeFragment;
let csharpModule;

function loadCsharp() {
  csharpModule ??= import("./csharp-course.js").catch((error) => {
    csharpModule = undefined;
    throw error;
  });
  return csharpModule;
}

function currentFragment() {
  try {
    return decodeURIComponent(location.hash.slice(1)) || "home";
  } catch {
    return "home";
  }
}

function routeTarget(fragment) {
  if (lessonTracks.has(fragment)) return { view: views.get("lesson") };
  const practice = /^practice\/[a-z]+(\/[a-z0-9-]+)?$/.exec(fragment);
  if (practice) return { view: views.get(practice[1] ? "practice-lab" : "practice") };
  const target = document.getElementById(fragment);
  return {
    view: views.get(fragment) || target?.closest("[data-learning-view]"),
    anchor: target === views.get(fragment) ? null : target
  };
}

function updateLessonLink() {
  const track = window.getLearningResumeTrack?.();
  lessonsLink.hash = lessonTracks.has(track) ? track : "lesson";
}

async function openSpecialLesson(fragment) {
  try {
    if (fragment === "csharp") await loadCsharp();
    if (currentFragment() !== fragment) return;
    const api = fragment === "csharp" ? window.CsharpCourse : window.AngularCourse;
    await api?.enter();
  } catch {
    if (currentFragment() !== fragment) return;
    document.getElementById("toast").textContent = "تعذّر فتح المسار. جرّب فتحه مرة أخرى من المسارات.";
    document.getElementById("toast").classList.add("show");
  }
}

function showView(fragment, { focus = false, openCourse = true } = {}) {
  const { view, anchor } = routeTarget(fragment);
  const section = view || views.get("home");
  const changed = activeFragment !== fragment;
  activeFragment = fragment;
  document.documentElement.dataset.learningView = section.id;
  for (const item of views.values()) item.hidden = item !== section;
  const navigationSection = ["build-page", "practice-lab"].includes(section.id) ? "practice" : section.id;
  if (section.id === "settings") {
    settingsLink?.setAttribute("aria-current", "page");
    breadcrumb.textContent = settingsLink?.title || "إعدادات الموقع";
  } else settingsLink?.removeAttribute("aria-current");
  for (const link of nav) {
    const current = link.dataset.navView === navigationSection;
    link.classList.toggle("active", current);
    if (current) {
      link.setAttribute("aria-current", "page");
      breadcrumb.textContent = link.title;
    } else {
      link.removeAttribute("aria-current");
    }
  }

  if (changed) utilities.open = false;
  if (openCourse && changed && lessonTracks.has(fragment)) void openSpecialLesson(fragment);
  if (openCourse && changed && fragment === "lesson") {
    window.dispatchEvent(new Event("steplearn:web-lesson-route"));
  }
  updateLessonLink();
  window.dispatchEvent(new CustomEvent("steplearn:viewchange", { detail: { view: section.id, fragment } }));

  const heading = document.getElementById(section.getAttribute("aria-labelledby"));
  if (anchor && section.contains(anchor)) {
    for (let disclosure = anchor.closest("details"); disclosure; disclosure = disclosure.parentElement.closest("details")) {
      disclosure.open = true;
    }
    anchor.scrollIntoView({ block: "start" });
  } else if (changed) {
    window.scrollTo(0, 0);
    if (focus) heading?.focus({ preventScroll: true });
  }
}

window.navigateLearningView = (fragment, options = {}) => {
  if (!routeTarget(fragment).view) return;
  const hash = "#" + fragment.split("/").map(encodeURIComponent).join("/");
  if (location.hash !== hash) history.pushState(null, "", hash);
  showView(fragment, { focus: true, ...options });
};

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href^='#']");
  if (link && event.button === 0 && !event.defaultPrevented && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    const fragment = link.hash.slice(1);
    if (routeTarget(fragment).view) {
      event.preventDefault();
      window.navigateLearningView(fragment);
    }
  }
  if (utilities.open && !utilities.contains(event.target)) utilities.open = false;
});

utilities.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && utilities.open) {
    utilities.open = false;
    utilities.querySelector("summary").focus();
  }
});

document.querySelectorAll("[data-csharp-open]").forEach((button) => {
  button.addEventListener("click", () => window.navigateLearningView("csharp"));
});
window.addEventListener("steplearn:open-csharp-curiosity", async (event) => {
  window.navigateLearningView("csharp", { openCourse: false });
  try {
    await loadCsharp();
    if (currentFragment() === "csharp") await window.CsharpCourse.openCuriosityTarget(event.detail);
  } catch {
    await openSpecialLesson("csharp");
  }
});
window.addEventListener("steplearn:coursechange", () => queueMicrotask(updateLessonLink));
window.addEventListener("hashchange", () => showView(currentFragment()));
document.addEventListener("DOMContentLoaded", () => showView(currentFragment()), { once: true });
