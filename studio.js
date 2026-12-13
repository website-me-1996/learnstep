import "./studio.css";
import { activeLearner, openReview, weeklyJournal } from "./local-teaching-ui.js";
import { weeklyPlanOptions } from "./weekly-coach.js";
import { uiText } from "./site-preferences.js";

const byId = id => document.getElementById(id);
const stage = byId("previewStage");
const frame = byId("preview");
const pixels = byId("viewportPixels");
const slider = byId("viewportSlider");
const presets = document.querySelectorAll(".preview-device-btn");
let requestedWidth = null;

// The iframe owns the layout viewport. Scale only its rendered pixels to fit.
function fitPreview() {
  if (!stage.clientWidth || !stage.clientHeight) return;
  const width = requestedWidth || document.documentElement.clientWidth;
  const scale = Math.min(1, stage.clientWidth / width);
  frame.style.width = width + "px";
  frame.style.setProperty("--frame-height", Math.ceil(stage.clientHeight / scale) + "px");
  frame.style.transform = "scale(" + scale + ")";
  frame.style.left = Math.max(0, (stage.clientWidth - width * scale) / 2) + "px";
  slider.value = width;
  if (document.activeElement !== pixels) pixels.value = width;
  byId("viewportScale").textContent = Math.round(scale * 100) + "%";
}

function resize(width) {
  requestedWidth = width;
  const mode = width === null ? "wide" : width === 390 ? "mobile" : "custom";
  stage.dataset.previewSize = mode;
  for (const button of presets) {
    const active = button.dataset.previewSize === mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  fitPreview();
}

for (const button of presets) {
  button.onclick = () => resize(button.dataset.previewSize === "mobile" ? 390 : null);
}
slider.oninput = () => resize(slider.valueAsNumber);
pixels.oninput = () => {
  if (pixels.value && pixels.validity.valid) resize(pixels.valueAsNumber);
};
pixels.onblur = fitPreview;
pixels.onkeydown = event => { if (event.key === "Enter") pixels.blur(); };
new ResizeObserver(fitPreview).observe(stage);
window.addEventListener("resize", fitPreview);
pixels.setAttribute("aria-label", uiText("العرض الدقيق بالبكسل", "Exact width in pixels"));
slider.setAttribute("aria-label", uiText("عرض الصفحة بالبكسل", "Page width in pixels"));

function expandPane(button, pane, caption) {
  function toggle(open) {
    if (open && pane.showPopover) {
      pane.popover = "manual";
      pane.showPopover();
    } else if (!open && pane.hasAttribute("popover")) {
      pane.hidePopover();
      pane.removeAttribute("popover");
    }
    pane.classList.toggle("studio-full", open);
    button.setAttribute("aria-pressed", String(open));
    button.textContent = open ? uiText("رجوع", "Back") : caption;
    if (open) button.focus();
    fitPreview();
  }
  button.textContent = caption;
  button.onclick = () => toggle(!pane.classList.contains("studio-full"));
  const close = () => {
    if (pane.classList.contains("studio-full")) toggle(false);
  };
  window.addEventListener("hashchange", close);
  window.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
  byId("run").addEventListener("click", close, true);
}
expandPane(byId("expandResult"), stage.closest(".preview-panel"), uiText("ملء النافذة", "Full window"));
expandPane(byId("expandCode"), byId("code").closest(".editor"), uiText("تكبير المحرر", "Expand editor"));


for (const button of document.querySelectorAll("[data-setting]")) {
  button.onclick = () => {
    const section = byId(button.dataset.setting);
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
  };
}
byId("coachSettings").onclick = () => byId("localTutorToggle").click();

const guide = byId("learningUtilities");
guide.addEventListener("toggle", () => {
  if (!guide.open) return;
  const task = Array.from(document.querySelectorAll(
    "#practiceTask, #guidedTask, #csharpInstruction, #angularLessonTask, .db-task-focus, #guideTitle"
  )).find(node => node.getClientRects().length && node.textContent.trim());
  const activeHint = document.querySelectorAll("[data-agent-hint], #csharpHintButton");
  const ask = Array.from(activeHint).find(button => button.getClientRects().length && !button.disabled);
  const week = weeklyJournal.summary(activeLearner());
  const plan = weeklyPlanOptions(week)[0];
  const action = byId("studyGo");
  const hint = ["practiceHint", "guidedHint"].map(byId).find(node => node.getClientRects().length);
  byId("studyFocus").textContent = task ? uiText("خطوتك الحالية", "Current step")
    : uiText("تدريب لخمس دقائق", "Five-minute practice");
  byId("studyTask").textContent = task?.textContent.trim()
    || (plan ? uiText(plan.instruction, plan.label) : byId("heroNextCopy").textContent);
  action.textContent = hint || ask ? uiText("افتح التلميح", "Open hint")
    : task ? uiText("ارجع للخطوة", "Go to step")
    : plan ? uiText("راجع الموضوع", "Review topic") : uiText("كمّل الدرس", "Resume lesson");
  action.onclick = async () => {
    guide.open = false;
    if (task) {
      if (!hint && ask) {
        ask.click();
        const result = ask.closest("[data-learning-agent]")?.querySelector("[data-agent-feedback]") || byId("csharpHint");
        result.scrollIntoView({ block: "center" });
        return;
      }
      if (hint) hint.open = true;
      const destination = hint || task;
      destination.tabIndex = -1;
      destination.focus();
      destination.scrollIntoView({ block: "center" });
    } else if (plan) {
      try { if (await openReview(week.focus)) return; } catch {}
      location.hash = "progress";
    } else location.hash = "lesson";
  };
});

// Stitch layouts share the original controls, storage and grading engines.
import "./workspace.css";
const q = selector => document.querySelector(selector);
const el = (tag, cls, copy) => {
  const n = document.createElement(tag);
  n.className = cls;
  if (copy) n.textContent = copy;
  return n;
};
const localized = [];
function textNode(tag, cls, ar, en) {
  const n = el(tag, cls);
  n.dataset.learnerText = "";
  localized.push(() => { n.textContent = uiText(ar, en); });
  return n;
}
function jump(hash, ar, en) {
  const a = textNode("a","ls-link",ar,en);
  a.href = "#" + hash;
  return a;
}
const tracks = [
  ["html","HTML","</>","رتّب محتوى الصفحة بعناصر واضحة.","Structure page content with semantic elements."],
  ["css","CSS","{ }","نسّق العناصر وغيّر توزيعها حسب عرض الشاشة.","Adapt spacing and layouts to screen width."],
  ["js","JavaScript","JS","اربط الأزرار والأحداث بتغييرات في الصفحة.","Make the page respond to actions and events."],
  ["database","SQL","SQL","استعلم عن البيانات واربط الجداول.","Query data and join related tables."],
  ["angular","Angular","A","ابنِ واجهة من مكوّنات مترابطة.","Create an interface using connected components."],
  ["csharp","C#","C#","اكتب منطق البرامج واختبر النتائج.","Write program logic and verify the results."]
];
const hero = q("#home .next-lesson-hero");
const greeting = el("header","ls-greeting");
const welcome = el("h2","");
welcome.dataset.learnerText = "";
greeting.append(welcome,textNode("p","","كمّل من آخر خطوة وصلت لها.","Pick up where you left off."));
byId("home").prepend(greeting);
const paths = el("section","studio-paths");
const pathHead = el("header","");
const deck = el("div","");
pathHead.append(textNode("h2","","المسارات التعليمية","Learning paths"),jump("courses","عرض كل المسارات","All paths"));
paths.append(pathHead,deck);
hero.after(paths);
const practiceLink = q("#home .guided-entry");
practiceLink.className = "ls-link ls-practice-link";
paths.append(practiceLink);
q("#home .learner-status-link").setAttribute("aria-labelledby","lsStatusLabel");
q("#home .status-link-copy strong").id = "lsStatusLabel";
const meter = el("div","studio-abilities");
const label = el("label","");
const ratio = el("bdi","");
ratio.dir = "ltr";
const bar = el("progress","");
bar.id = label.htmlFor = "lsTrackProgress";
meter.append(label,ratio,bar);
q("#home .hero-actions").before(meter);
const catalogHead = el("header","ls-catalog");
const filters = el("div","ls-filters");
const activePath = el("article","ls-active");
const activeInfo = el("div","");
const activeName = el("h3","");
activeInfo.append(textNode("small","","المسار الحالي","Current path"),activeName);
const resume = jump("lesson","تابع الدرس","Continue lesson");
activePath.append(activeInfo,resume);
catalogHead.append(activePath,filters);
q("#courses .courses").before(catalogHead);
const noMatch = textNode("p","ls-empty","مفيش مسارات بالحالة دي حاليًا.","No paths with this status yet.");
q("#courses .courses").after(noMatch);
q("#courses .courses").after(q("#courses .guided-course-entry"));
const cards = tracks.map(([key,name,symbol,ar,en],i) => {
  const target = q(i<4 ? '#courses [data-course="'+key+'"]' : '#courses [data-'+key+'-open]');
  const small = el("small","ls-count");
  small.dir = "ltr";
  const badge = el("bdi","ls-glyph",symbol);
  badge.dir = "ltr";
  badge.setAttribute("aria-hidden","true");
  target.dataset.path = key;
  target.prepend(badge);
  target.append(textNode("small","ls-desc",ar,en),small);
  const quick = el("button","ls-quick");
  const status = el("small","ls-count");
  status.dir = "ltr";
  if (i<3) {
    quick.type = "button";
    quick.dataset.path = key;
    quick.append(badge.cloneNode(true),el("bdi","ls-name",name),textNode("small","ls-desc",ar,en),status);
    quick.onclick = () => { target.click(); window.navigateLearningView("lesson"); };
    deck.append(quick);
  }
  return {key,name,target,small,status};
});
let filter = "all";
function applyFilter() {
  for (const btn of filters.children) btn.setAttribute("aria-pressed",String(filter===btn.value));
  for (const card of cards) card.target.hidden = filter!=="all" && card.phase!==filter;
  noMatch.hidden = cards.some(card=>!card.target.hidden);
}
for (const [value,ar,en] of [["all","الكل","All"],["active","قيد التعلّم","In progress"],["done","مكتملة","Completed"]]) {
  const btn = textNode("button","",ar,en);
  btn.type="button";
  btn.value=value;
  btn.onclick=()=>{ filter=value; applyFilter(); };
  filters.append(btn);
}
const activity = el("section","ls-week");
const chart = el("div","ls-chart");
activity.append(textNode("h3","","محاولات آخر ٧ أيام","Attempts over the last 7 days"),chart);
byId("learnerEvaluations").before(q("#progress .stats"),activity);
const resumeProgress = jump("lesson","تابع من حيث توقفت","Resume learning");
q(".progress-heading-actions").prepend(resumeProgress);
function updateWeek() {
  const days = weeklyJournal.activity(activeLearner());
  const max = Math.max(1,...days.map(day=>day.attempts));
  const format = new Intl.DateTimeFormat(uiText("ar-EG","en"),{weekday:"short"});
  chart.replaceChildren(...days.map(day=>{
    const col = el("div","");
    const line = el("meter","");
    line.min = 0;
    line.max = max;
    line.value = day.attempts;
    line.setAttribute("aria-label",format.format(day.at));
    col.append(el("span","",format.format(day.at)),line,el("b","",String(day.attempts)));
    return col;
  }));
}
function refreshOverview() {
  const learner = window.LearnerProfiles?.active();
  const named = learner && learner.id !== "default";
  welcome.textContent = named ? uiText("مرحبًا، ","Welcome, ")+learner.name : uiText("مرحبًا بعودتك","Welcome back");
  const key = window.getLearningResumeTrack?.() || "html";
  const active = cards.find(card=>card.key===key) || cards[0];
  for (const card of cards) {
    const track = card.key;
    const source = window.getLearningPathProgress?.(track) || byId(track+"CourseCard")?.dataset;
    const total = Number(source?.total) || 0;
    const count = Math.min(Number(source?.count) || 0,total);
    card.phase = total && count===total ? "done" : (count || card===active ? "active" : "new");
    card.status.textContent = card.small.textContent = total ? count+" / "+total+uiText(" درس"," lessons") : "";
    if (card===active) {
      activeName.textContent = card.name + (total ? " · "+card.status.textContent : "");
      meter.hidden = !total;
      label.textContent = uiText("تقدّم المسار","Path progress")+" · "+card.name;
      ratio.textContent = card.status.textContent;
      bar.max = total || 1;
      bar.value = count;
    }
  }
  resume.href = resumeProgress.href = ["angular","csharp"].includes(key) ? "#"+key : "#lesson";
  applyFilter();
  if (!byId("progress").hidden) updateWeek();
}
const projectNav = el("nav","ls-project-nav");
q(".project-layout").id="projectEditor";
q(".starter-projects").id="miniProjects";
projectNav.append(jump("projectEditor","بطاقتي","My card"),jump("projectCuriositySection","أفكاري وتجارب الكود","Ideas and snapshots"),jump("miniProjects","مشاريع قصيرة","Mini projects"),jump("build-page","ابنِ صفحة","Build a page"));
byId("project").prepend(textNode("h2","ls-project-title","مشاريعي","My projects"),projectNav);
q(".project-layout").after(byId("projectGrowth"));
const savedProjects = byId("projectCuriositySection");
function arrangeProjects() {
  const saved = q("#projectTinkerSnapshots .tinker-snapshot-card") || q("#projectIdeaList .idea-queue-item");
  if (saved && !savedProjects.contains(document.activeElement)) projectNav.after(savedProjects);
}
window.addEventListener("steplearn:viewchange", event => {
  if (event.detail.fragment === "project") arrangeProjects();
});
if (!byId("project").hidden) arrangeProjects();
const actions = el("div","ls-library-actions");
actions.append(jump("build-page","ورشة بناء صفحة","Page workshop"));
q("#practice .sectionhead").append(actions);
const guideLinks = el("div","ls-mentor-links");
guideLinks.append(jump("coachPanel","إعداد المدرب المحلي","Local coach settings"),jump("practice","اختر تمرينًا","Choose an exercise"));
q(".study-plan").append(guideLinks);
const sidebarSettings = byId("siteSettingsLink");
const mainNav = q("#sidebar .nav");
const secondaryNav = el("nav","ls-secondary");
const navLinks = [...mainNav.children];
const mobileLayout = window.matchMedia("(max-width: 767px)");
const settingsText = textNode("span","nav-text","الإعدادات","Settings");
sidebarSettings.append(settingsText);
q(".shell").prepend(secondaryNav);
function arrangeNavigation() {
  mainNav.append(...navLinks,sidebarSettings);
  if (mobileLayout.matches) {
    for (const link of navLinks) {
      if (["progress","lesson","project"].includes(link.dataset.navView)) secondaryNav.append(link);
    }
  }
}
arrangeNavigation();
mobileLayout.addEventListener("change",arrangeNavigation);
// Lesson shortcuts keep the live editor mounted, including unsaved drafts.
const segments = el("div","ls-segments");
const read = textNode("button","","الشرح","Explanation");
const write = textNode("button","","التطبيق","Practice");
segments.append(read,write);
q("#webLessonArticle .cardhead").after(segments);
function choosePane(edit) {

  const target = edit ? q("#webLessonArticle .editor-preview-split") : byId("htmlGuide");
  if (edit) q('.mobile-tab-btn[data-tab="editor"]').click();
  for (const btn of [read,write]) btn.setAttribute("aria-pressed",String(btn===(edit ? write : read)));
  target.scrollIntoView({block:"start"});
  if (edit) byId("code").focus({ preventScroll:true });
}
read.type = write.type = "button";
read.onclick = () => choosePane(false);
write.onclick = () => choosePane(true);
read.setAttribute("aria-pressed","true");
write.setAttribute("aria-pressed","false");

// Native layout widths for workshop previews. The guided sizing task keeps its own constraint.
const preview = byId("guidedPreview");
const widths = el("div","ls-widths");
preview.before(widths);
function resizeWorkshop(px) {
  for (const item of widths.children) item.setAttribute("aria-pressed",String(+item.value===px));
  if (px) preview.style.inlineSize = px+"px";
  else preview.style.removeProperty("inline-size");
}
for (const width of [0,390,768,1280]) {
  const button = width ? el("button","",width+"px") : textNode("button","","تلقائي","Auto");
  button.type = "button";
  button.value = String(width);
  button.onclick = () => resizeWorkshop(width);
  widths.append(button);
}
function setupWorkshop() {
  widths.hidden = preview.hidden || preview.classList.contains("guided-narrow-preview");
  if (widths.hidden) resizeWorkshop(0);
}
resizeWorkshop(0);
setupWorkshop();
new MutationObserver(setupWorkshop).observe(preview,{attributes:true,attributeFilter:["hidden","class"]});
function localizeLayout() {
  for (const update of localized) update();
  secondaryNav.ariaLabel = uiText("مساحة المتعلّم","Learner tools");
  sidebarSettings.title = sidebarSettings.ariaLabel = uiText("الإعدادات","Settings");
  refreshOverview();
}
function syncLayout() {
  sidebarSettings.classList.toggle("active",!byId("settings").hidden);
  if (!byId("settings").hidden) sidebarSettings.setAttribute("aria-current","page");
  else sidebarSettings.removeAttribute("aria-current");
  if (["home","progress","courses"].some(id=>!byId(id).hidden)) refreshOverview();
}
localizeLayout();
syncLayout();
window.addEventListener("steplearn:viewchange",syncLayout);
window.addEventListener("load",syncLayout);
new MutationObserver(localizeLayout).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
const lessonChanges = new MutationObserver(syncLayout);
for (const id of ["heroNextTitle","htmlCourseCount","cssCourseCount","jsCourseCount","databaseCourseCount","angularCourseCard","csharpCourseCard"]) {
  lessonChanges.observe(byId(id),{childList:true});
}

import "./first-lesson.js";
