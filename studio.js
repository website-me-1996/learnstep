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

// Reuse the live learner meter and the normal course selection flow.
const homeHero = document.querySelector("#home .next-lesson-hero");
const abilityMeter = byId("meter");
const abilityLabel = byId("progressLabel");
if (homeHero && abilityMeter && abilityLabel) {
  const summary = document.createElement("div");
  summary.className = "studio-abilities";
  const label = document.createElement("label");
  const bar = document.createElement("progress");
  bar.max = 100;
  bar.id = "studioAbilities";
  label.htmlFor = bar.id;
  const value = document.createElement("bdi");
  summary.append(label, value, bar);
  homeHero.querySelector(".hero-actions").before(summary);
  function refreshAbilities() {
    label.textContent = uiText("قدرات اكتسبتها", "Skills gained");
    bar.value = parseFloat(abilityMeter.style.width) || 0;
    value.textContent = bar.value + "%";
  }
  const watcher = new MutationObserver(refreshAbilities);
  watcher.observe(abilityMeter, { attributes: true, attributeFilter: ["style"] });
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  refreshAbilities();
}

if (homeHero) {
  const paths = document.createElement("section");
  paths.className = "studio-paths";
  const link = document.createElement("a");
  link.href = "#courses";
  const title = document.createElement("h2");
  const head = document.createElement("header");
  head.append(title, link);
  paths.append(head);
  const cards = document.createElement("div");
  for (const [key, name, symbol] of [["html","HTML","</>"],["css","CSS","{ }"],["js","JavaScript","JS"]]) {
    const target = document.querySelector('#courses [data-course="' + key + '"]');
    if (!target) continue;
    const card = document.createElement("button");
    card.type = "button";
    const icon = document.createElement("span");
    icon.dir = "ltr";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = symbol;
    card.append(icon, name);
    card.addEventListener("click", () => {
      target.click();
      location.hash = "lesson";
    });
    cards.append(card);
  }
  function localizePaths() {
    title.textContent = uiText("مسارات الويب", "Web paths");
    link.textContent = uiText("كل المسارات", "All paths");
  }
  localizePaths();
  new MutationObserver(localizePaths).observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
  paths.append(cards);
  homeHero.after(paths);
}
