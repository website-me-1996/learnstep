import "./first-lesson.css";
import { uiText } from "./site-preferences.js";

const reloadKey = "learnstep-intro-language";
function showFirstLesson() {
  // The language switch reloads the application after registering the learner.
  let switching = false;
  try {
    switching = sessionStorage.getItem(reloadKey) === document.documentElement.lang;
    sessionStorage.removeItem(reloadKey);
  } catch { /* Storage may be disabled. Direct navigation still works. */ }
  if (location.hash && location.hash !== "#home") return;
  const profiles = window.LearnerProfiles;
  if (!profiles?.firstVisit && !(switching && profiles?.active().id === "default")) return;

  const shell = document.querySelector(".shell");
  const intro = document.createElement("main");
  intro.className = "first-lesson";
  intro.dataset.learnerText = "";
  intro.innerHTML = `
    <header>
      <span dir="ltr"><img src="/favicon.svg" alt="" width="36" height="36">Learn Step</span>
      <button type="button" class="intro-language" lang="${uiText("en","ar")}">${uiText("English","العربية")}</button>
    </header>
    <section aria-labelledby="intro-title">
      <div>
        <h1 id="intro-title">${uiText("ابنِ أول صفحة ويب","Build your first web page")}</h1>
        <p>${uiText("جرّب كتابة عنوان بلغة HTML وشاهد كيف يظهر على صفحتك.","Try writing a heading in HTML and see it appear on your page.")}</p>
        <button type="button" class="intro-start">${uiText("ابدأ أول درس تفاعلي","Start your first interactive lesson")} <span aria-hidden="true">${uiText("←","→")}</span></button>
      </div>
      <img src="/learn-stairs.svg" alt="" width="420" height="308">
    </section>
    <footer><button type="button" class="intro-more">${uiText("استكشف المسارات والأدوات","Explore courses and tools")}</button></footer>`;
  function dismiss() {
    window.removeEventListener("steplearn:viewchange", onView);
    intro.remove();
    shell.classList.remove("intro-inactive");
  }
  function onView(event) {
    if (event.detail.view !== "home") dismiss();
  }
  intro.querySelector(".intro-start").onclick = () => {
    dismiss();
    window.navigateLearningView("lesson");
  };
  intro.querySelector(".intro-more").onclick = () => {
    dismiss();
    document.getElementById("homeViewTitle").focus();
  };
  intro.querySelector(".intro-language").onclick = () => {
    try { sessionStorage.setItem(reloadKey, uiText("en","ar")); }
    catch { /* The settings handler reports persistence failures. */ }
    document.getElementById("siteLanguageToggle").click();
  };
  window.addEventListener("steplearn:viewchange", onView);
  shell.classList.add("intro-inactive");
  shell.before(intro);
}
if (document.readyState === "complete") showFirstLesson();
else window.addEventListener("DOMContentLoaded", showFirstLesson, { once: true });
