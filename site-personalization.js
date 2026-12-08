import "@fontsource-variable/noto-sans-arabic";
import "./site-personalization.css";
import { applySitePreferences, defaultPreferences, sitePreferences, uiText } from "./site-preferences.js";
import { glyphsIn, iconForGlyph, siteIcon, stripGlyphs } from "./site-icons.js";
import { installRewards, playSuccessSound } from "./learner-rewards.js";

const unmodified = "svg, script, style, noscript, pre, code, input, textarea, [contenteditable], [data-learner-text], .cm-editor, .idea-queue-copy b, #profileNamePreview, #profileRolePreview, #profileAboutPreview, #learnerActiveName, .learner-profile-row > span";
const attrs = ["aria-label", "title", "placeholder", "alt"];
const authored = "#heroCuriosityText, #guideCopy, #lessonObjective, .step-task, #csharpExplanation, #csharpInstruction, #angularLessonConcept, .weekly-coach-topic, .course-lesson-question";
let englishText = () => null;

function decorateElement(element) {
  const iconName = element.dataset?.siteIcon;
  if (iconName && !element.firstElementChild) {
    element.append(siteIcon(iconName));
    element.setAttribute("aria-hidden", "true");
  }
  for (const attribute of attrs) {
    const value = element.getAttribute(attribute);
    if (!value) continue;
    const plain = stripGlyphs(value).trim();
    const translation = englishText(plain);
    if (translation && translation !== value) element.setAttribute(attribute, translation);
    else if (value !== plain && plain && glyphsIn(value).length) element.setAttribute(attribute, plain);
  }
}

function decorateText(node) {
  if (!node.parentElement || node.parentElement.closest(unmodified)) return;
  const source = node.data;
  if (!source?.trim()) return;
  const symbols = glyphsIn(source);
  const translated = englishText(symbols.length ? stripGlyphs(source) : source);
  if (!translated && document.documentElement.lang === "en" && /\p{Script=Arabic}/u.test(source)) {
    const content = node.parentElement.closest(authored);
    if (content) {
      content.lang = "ar";
      content.dir = "rtl";
    }
  }
  if (!symbols.length) {
    if (translated && translated !== source.trim()) {
      node.data = source.replace(source.trim(), translated);
    }
    return;
  }
  const contents = document.createDocumentFragment();
  if (translated) {
    // Most glyphs are a prefix or suffix. Keep their placement when replacing
    // the label, while keeping the icon out of the accessible name.
    const leading = symbols[0].index === source.search(/\S/);
    if (!leading) contents.append(document.createTextNode(translated + " "));
    for (const symbol of symbols) contents.append(iconForGlyph(symbol[0]));
    if (leading) contents.append(document.createTextNode(" " + translated));
  } else {
    let offset = 0;
    for (const symbol of symbols) {
      if (offset < symbol.index) contents.append(document.createTextNode(source.slice(offset, symbol.index)));
      contents.append(iconForGlyph(symbol[0]));
      offset = symbol.index + symbol[0].length;
    }
    if (offset < source.length) contents.append(document.createTextNode(source.slice(offset)));
  }
  node.replaceWith(contents);
}

function decorateBranch(node) {
  if (node.nodeType === Node.TEXT_NODE) return decorateText(node);
  if (node.nodeType !== Node.ELEMENT_NODE || node.closest(unmodified)) {
    // Input placeholders and textarea labels are UI. Their values are not.
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) decorateElement(node);
    return;
  }
  decorateElement(node);
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, item => {
    if (item.nodeType === Node.ELEMENT_NODE && item.matches(unmodified)) {
      if (item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement) decorateElement(item);
      return NodeFilter.FILTER_REJECT;
    }
    return NodeFilter.FILTER_ACCEPT;
  });
  const textNodes = [];
  while (walker.nextNode()) {
    const child = walker.currentNode;
    if (child.nodeType === Node.TEXT_NODE) textNodes.push(child);
    else decorateElement(child);
  }
  for (const child of textNodes) decorateText(child);
}

function decorateLegacyUI() {
  decorateBranch(document.body);
  const observer = new MutationObserver(records => {
    const branches = new Set();
    for (const record of records) {
      if (record.type === "attributes") {
        if (!record.target.closest("svg, [data-learner-text], .cm-editor")) decorateElement(record.target);
      } else if (record.type === "characterData") branches.add(record.target);
      else for (const node of record.addedNodes) branches.add(node);
    }
    for (const node of branches) if (node.isConnected) decorateBranch(node);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attrs });
  return observer;
}

function installSettings() {
  const form = document.getElementById("sitePreferencesForm");
  const status = document.getElementById("sitePreferencesStatus");
  if (!form || !status) return;
  function synchronizeForm() {
    const value = sitePreferences.get();
    for (const input of form.querySelectorAll("input, select")) {
      if (input.type === "checkbox") input.checked = value[input.name];
      else if (input.type === "radio") input.checked = value[input.name] === input.value;
      else input.value = value[input.name];
    }
  }
  function save(patch) {
    const before = sitePreferences.get();
    const persisted = sitePreferences.set(patch);
    const after = sitePreferences.get();
    // Rebuild localized legacy content once on a language change. Drafts and
    // the selected route are already persisted by the learning shell.
    if (after.language !== before.language) {
      if (persisted) {
        window.location.reload();
        return;
      }
      sitePreferences.set({ language: before.language });
    }
    applySitePreferences(sitePreferences.get());
    synchronizeForm();
    status.textContent = persisted
      ? uiText("إعداداتك محفوظة على هذا الجهاز.", "Preferences are saved on this device.")
      : uiText("لم يحفظ المتصفح الإعدادات لهذه الزيارة.", "The browser could not save your preferences.");
  }
  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("change", event => {
    const { name, type, value, checked } = event.target;
    if (!Object.hasOwn(defaultPreferences, name) || (type === "radio" && !checked)) return;
    save({ [name]: type === "checkbox" ? checked : value });
  });
  document.getElementById("resetSitePreferences")?.addEventListener("click", () => save(defaultPreferences));
  document.getElementById("previewSuccessSound")?.addEventListener("click", async () => {
    if (!sitePreferences.get().sound) {
      status.textContent = uiText("فعّل صوت التشجيع لتجربة النغمة.", "Enable the success sound to preview it.");
      return;
    }
    if (!await playSuccessSound()) {
      status.textContent = uiText("تعذّر تشغيل النغمة في هذا المتصفح.", "This browser could not play the chime.");
    }
  });
  synchronizeForm();
}

async function initializeSitePresentation() {
  const settings = sitePreferences.get();
  window.LearnStepPreferences = sitePreferences;
  applySitePreferences(settings);
  installSettings();
  installRewards();
  if (settings.language === "en") {
    const localized = await import("./site-locale-en.js");
    englishText = localized.englishText;
    document.title = "LearnStep — learn programming by doing";
    document.getElementById("englishLessonNotice").hidden = false;
    document.querySelector(".landing-preview-paper")?.setAttribute("dir", "ltr");
    const demo = document.querySelector(".landing-code-pane code");
    for (const node of demo?.childNodes || []) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      node.data = node.data.replace("فكرتك تبدأ هنا", "Your idea starts here").replace("خطوة واحدة في كل مرة", "One step at a time");
    }
  }
  decorateLegacyUI();
}

void initializeSitePresentation();
