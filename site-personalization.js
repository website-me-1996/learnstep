import "@fontsource-variable/noto-sans-arabic";
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-700.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "./site-personalization.css";
import { applySitePreferences, defaultPreferences, sitePreferences, uiText } from "./site-preferences.js";
import { themes, fonts, canUseAppearance } from "./appearance-options.js";
import { createCurriculumLocale, lessonTracks } from "./curriculum-language.js";
import { glyphsIn, iconForGlyph, siteIcon, stripGlyphs } from "./site-icons.js";
import { getEarnedStars, installRewards, playSuccessSound } from "./learner-rewards.js";
import { installProgressSync } from "./progress-sync-ui.js";

const unmodified = "svg, script, style, noscript, pre, code, input, textarea, [contenteditable], [data-learner-text], .cm-editor, .idea-queue-copy b, #profileNamePreview, #profileRolePreview, #profileAboutPreview, #learnerActiveName, .learner-profile-row > span";
const attrs = ["aria-label", "title", "placeholder", "alt"];
const authored = [
  "[data-lesson-copy]", "#heroCuriosityText", "#heroNextTitle", "#heroNextCopy", "#guideTitle", "#guideCopy",
  "#lessonObjective", ".step-task", ".lesson-breakdown > :is(li,h5,div,p)", "#title", "#sub",
  "#csharpLessonTitle", "#csharpStepTitle", "#csharpExplanation", "#csharpInstruction", "#csharpBreakdown li",
  "#csharpQuiz p", "#angularLessonTitle", "#angularLessonConcept", "#angularLessonFlow",
  ".basic-structure:not(.lesson-target)", ".step-benefit > span", ".weekly-coach-topic",
  ".course-lesson-question", ".predict-hook-question", ".predict-option-btn", ".roaditem b"
].join(",");
const renderedEnglish = new WeakMap();
let englishText = () => null;

function translateAuthored(element) {
  if (document.documentElement.lang !== "en" || !element.matches(authored) || element.closest(unmodified)) return;
  const source = element.textContent;
  if (source === renderedEnglish.get(element) || !/\p{Script=Arabic}/u.test(source) || element.querySelector(":not(code, bdi, strong, em, span, br, small)")) return;
  const translation = englishText(source);
  element.lang = translation ? "en" : "ar";
  element.dir = translation ? "ltr" : "rtl";
  if (!translation || source === translation) return;
  const fragments = translation.split(/(`[^`\n]+`|<[!/a-zA-Z][^<>\n]*>)/g);
  element.replaceChildren(...fragments.filter(Boolean).map(fragment => {
    if (!/^[`<]/.test(fragment)) return document.createTextNode(fragment);
    const snippet = document.createElement("code");
    snippet.dir = "ltr";
    snippet.textContent = fragment.startsWith("`") ? fragment.slice(1, -1) : fragment;
    return snippet;
  }));
  renderedEnglish.set(element, element.textContent);
}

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
  translateAuthored(node);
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
    else {
      translateAuthored(child);
      decorateElement(child);
    }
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
      } else {
        const host = record.type === "characterData" ? record.target.parentElement : record.target;
        const content = host?.closest?.(authored);
        if (content && !host.closest(unmodified)) branches.add(content);
        else if (record.type === "characterData") branches.add(record.target);
        else for (const node of record.addedNodes) branches.add(node);
      }
    }
    for (const node of branches) if (node.isConnected) decorateBranch(node);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attrs });
  return observer;
}

function installSettings() {
  const form = document.getElementById("sitePreferencesForm");
  const status = document.getElementById("sitePreferencesStatus");
  const languageToggle = document.getElementById("siteLanguageToggle");
  const languageCode = document.getElementById("siteLanguageCode");
  const chooseTheme = document.getElementById("siteThemeChoices");
  const chooseFont = document.getElementById("siteFont");
  const fontUnlocks = document.getElementById("siteFontUnlocks");
  if (!form || !status) return;
  let stars;
  function lockedLabel(option) {
    const count = new Intl.NumberFormat(uiText("ar-EG", "en-US")).format(option.stars);
    return uiText(`تحتاج ${count} نجوم`, `Unlocks at ${count} stars`);
  }
  function buildAppearanceOptions(count) {
    stars = count;
    chooseTheme.replaceChildren(...themes.map(option => {
      const locked = option.stars > stars;
      const label = document.createElement("label");
      label.className = "theme-option";
      label.dataset.themeOption = option.id;
      if (locked) label.dataset.locked = "true";
      const radio = document.createElement("input");
      Object.assign(radio, { type: "radio", name: "theme", value: option.id, disabled: locked });
      const swatch = document.createElement("span");
      swatch.className = "theme-swatch";
      swatch.setAttribute("aria-hidden", "true");
      for (let index = 0; index < 3; index++) swatch.append(document.createElement("i"));
      if (locked) swatch.append(siteIcon("lock"));
      const title = document.createElement("b");
      title.textContent = uiText(option.ar, option.en);
      label.append(radio, swatch, title);
      if (locked) {
        const requirement = document.createElement("small");
        requirement.className = "theme-lock";
        requirement.textContent = lockedLabel(option);
        label.append(requirement);
      }
      return label;
    }));
    chooseFont.replaceChildren(...fonts.map(font => {
      const option = new Option(uiText(font.ar, font.en), font.id);
      option.disabled = font.stars > stars;
      if (option.disabled) option.text += ` · ${lockedLabel(font)}`;
      return option;
    }));
    fontUnlocks.replaceChildren(...fonts.filter(font => font.stars > stars).map(font => {
      const row = document.createElement("div");
      row.className = "font-unlock-item theme-lock";
      const title = document.createElement("bdi");
      title.textContent = uiText(font.ar, font.en);
      row.append(siteIcon("lock"), title, document.createTextNode(lockedLabel(font)));
      return row;
    }));
    fontUnlocks.hidden = !fontUnlocks.childElementCount;
  }
  function synchronizeForm() {
    const count = getEarnedStars();
    if (stars !== count) buildAppearanceOptions(count);
    const value = applySitePreferences(sitePreferences.get(), count);
    for (const input of form.querySelectorAll("input, select")) {
      if (input.type === "checkbox") input.checked = value[input.name];
      else if (input.type === "radio") input.checked = value[input.name] === input.value;
      else input.value = value[input.name];
    }
    const label = uiText("التبديل إلى الإنجليزية", "Switch to Arabic");
    languageToggle.setAttribute("aria-label", label);
    languageToggle.title = label;
    languageCode.textContent = uiText("EN", "ع");
    languageCode.lang = uiText("en", "ar");
  }
  function save(patch) {
    for (const kind of ["theme", "font"]) {
      if (kind in patch && !canUseAppearance(kind, patch[kind], getEarnedStars())) return;
    }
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
    synchronizeForm();
    status.textContent = persisted
      ? uiText("إعداداتك محفوظة على هذا الجهاز.", "Preferences are saved on this device.")
      : uiText("لم يحفظ المتصفح الإعدادات لهذه الزيارة.", "The browser could not save your preferences.");
  }
  form.addEventListener("submit", event => event.preventDefault());
  languageToggle.addEventListener("click", () => save({ language: uiText("en", "ar") }));
  window.addEventListener("steplearn:stars-changed", synchronizeForm);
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

function installCurriculumLanguage(interfaceText) {
  const locale = createCurriculumLocale();
  englishText = source => interfaceText(source, locale.translate) || locale.translate(source);
  window.translateLearningText = source => englishText(source) || source;
  const notice = document.getElementById("englishLessonNotice");
  let request = 0;
  async function update(track = window.getLearningResumeTrack?.()) {
    const current = ++request;
    const hash = location.hash;
    if (hash.startsWith("#csharp")) track = "csharp";
    if (hash.startsWith("#angular")) track = "angular";
    if (!lessonTracks.includes(track)) track = "html";
    notice.hidden = locale.has(track);
    notice.textContent = "Loading the English lesson…";
    try {
      await locale.load(track);
      if (current === request) notice.hidden = true;
      decorateBranch(document.body);
    } catch {
      if (current === request) notice.textContent = "English lesson text is temporarily unavailable. Try again when you’re online.";
    }
  }
  void locale.load("interface").then(() => decorateBranch(document.body)).catch(() => {});
  window.addEventListener("steplearn:coursechange", event => void update(event.detail.course));
  window.addEventListener("steplearn:viewchange", () => void update());
  window.addEventListener("online", () => void update());
  document.addEventListener("focusin", event => {
    if (!event.target.matches?.('input[type="search"]')) return;
    for (const track of lessonTracks) void locale.load(track).then(() => decorateBranch(document.body)).catch(() => {});
  });
  void update();
}

async function initializeSitePresentation() {
  const settings = sitePreferences.get();
  window.LearnStepPreferences = sitePreferences;
  applySitePreferences(settings, getEarnedStars());
  installSettings();
  installRewards();
  installProgressSync();
  if (settings.language === "en") {
    const localized = await import("./site-locale-en.js");
    installCurriculumLanguage(localized.englishText);
    document.title = "Learn Step — learn programming by doing";
    document.querySelector(".landing-preview-paper")?.setAttribute("dir", "ltr");
    const demo = document.querySelector(".landing-code-pane code");
    for (const node of demo?.childNodes || []) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      node.data = node.data.replace("فكرتك تبدأ هنا", "Your idea starts here").replace("خطوة واحدة في كل مرة", "One step at a time");
    }
  }
  decorateLegacyUI();
}

if (window.LearnerProfiles) void initializeSitePresentation();
else window.addEventListener("DOMContentLoaded", () => void initializeSitePresentation(), { once: true });
