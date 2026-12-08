import { createSyncClient, makeLinkCode, readLinkCode } from "./progress-sync-client.js";
import { createProgressStore, mergeProgress, sameProgress } from "./progress-sync-data.js";
import { uiText } from "./site-preferences.js";

export function installProgressSync() {
  const byId = id => document.getElementById(id);
  const panel = byId("syncProgress");
  const learner = window.LearnerProfiles?.active();
  if (!panel || !learner) return;

  const { id: profileId } = learner;
  const key = "learnstep-sync-code-v1:" + profileId;
  const timeKey = "learnstep-sync-time-v1:" + profileId;
  const status = byId("syncStatus");
  const showCode = byId("syncShowCode");
  const codeBox = byId("syncCodeBox");
  const codeField = byId("syncShareCode");
  const joinField = byId("syncCode");
  const currentProfile = () => window.LearnerProfiles.active().id === profileId;
  let code;
  let cachedClient;
  let busy = false;
  let pendingApply = false;
  let timer;
  let lastNetwork = 0;
  let lastSent;
  try { code = readLinkCode(localStorage.getItem(key)); } catch {}

  function message(ar, en) { status.textContent = uiText(ar, en); }
  function ready() {
    const view = document.documentElement.dataset.learningView;
    return ["home", "progress", "settings", "courses"].includes(view) &&
      !document.querySelector("dialog[open]");
  }
  function showSaved(savedAt) {
    const time = new Intl.DateTimeFormat(uiText("ar-EG", "en-US"), { dateStyle: "short", timeStyle: "short" }).format(savedAt);
    message(`آخر مزامنة ${time}`, `Last synced ${time}`);
  }
  function refresh() {
    byId("syncSetup").hidden = Boolean(code);
    byId("syncLinked").hidden = !code;
    for (const control of panel.querySelectorAll("button,input")) control.disabled = busy;
    if (!code) {
      codeField.value = "";
      codeBox.hidden = true;
      showCode.setAttribute("aria-expanded", "false");
      showCode.textContent = uiText("اعرض رمز الربط", "Show link code");
    }
  }
  function showError(error) {
    switch (error?.message) {
      case "code":
        message("تأكد إنك نسخت رمز الربط كاملًا.", "Check that you copied the complete link code.");
        break;
      case "code_not_found":
        message("الرمز ده غير موجود. انسخ الرمز من الجهاز المرتبط.", "This code does not exist. Copy the link code from your linked device.");
        break;
      case "limit":
        message("وصل سجل المزامنة للحجم المتاح. تقدّمك محفوظ على الجهاز.", "This progress record exceeds the sync limit. Your progress is saved on this device.");
        break;
      case "device_storage":
        message("المتصفح لم يستطع حفظ التقدّم. تأكد من توفر مساحة على الجهاز.", "The browser could not save progress. Check available device storage.");
        break;
      default:
        message("تعذّرت المزامنة حاليًا. جرّب لما تكون متصل بالإنترنت.", "Sync is unavailable right now. Try again when you’re online.");
    }
  }
  async function synchronize({ nextCode = code, join = false, manual = false } = {}) {
    if (busy || !nextCode || !currentProfile()) return;
    busy = true;
    refresh();
    try {
      const store = createProgressStore({ storage: localStorage, keys: window.LearnerProfiles.storageKeys(profileId), profileId,
        angular: window.LearnStepAngularProgress });
      const local = await store.snapshot();
      if (!manual && !pendingApply && Date.now() - lastNetwork < 120_000 && sameProgress(local, lastSent)) return;
      if (manual) message("بنزامن تقدّمك…", "Syncing your progress…");
      const client = code === nextCode && cachedClient ? cachedClient : await createSyncClient(nextCode);
      const { progress, savedAt } = await client.sync(local, { join });
      lastNetwork = Date.now();
      lastSent = local;
      if (!currentProfile()) return;
      try {
        localStorage.setItem(key, nextCode);
        localStorage.setItem(timeKey, String(savedAt));
      } catch { throw new Error("device_storage"); }
      code = nextCode;
      cachedClient = client;
      joinField.value = "";
      const latest = await store.snapshot();
      pendingApply = !sameProgress(mergeProgress(latest, progress), latest);
      if (pendingApply && ready() && currentProfile()) {
        // Refresh the running page's caches before any exit handler can save old data.
        window.dispatchEvent(new Event("steplearn:before-progress-import"));
        const updated = await store.apply(progress, () => ready() && currentProfile(), () => {
          window.dispatchEvent(new Event("steplearn:progress-imported"));
        });
        if (updated) {
          window.location.reload();
          return;
        }
      }
      if (pendingApply) message("في إنجاز من جهاز تاني. هيتضاف لما ترجع للرئيسية أو التقدّم.", "New progress from another device will appear when you return to Home or Progress.");
      else showSaved(savedAt);
      if (manual && !join) codeField.value = code;
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      refresh();
    }
  }
  function schedule(delay = 1300) {
    if (!code) return;
    clearTimeout(timer);
    timer = setTimeout(() => void synchronize(), delay);
  }
  byId("syncCreate").addEventListener("click", async () => {
    await synchronize({ nextCode: makeLinkCode(), manual: true });
    if (code && codeBox.hidden) showCode.click();
  });
  byId("syncJoin").addEventListener("submit", event => {
    event.preventDefault();
    const nextCode = readLinkCode(joinField.value);
    if (!nextCode) return showError(new Error("code"));
    void synchronize({ nextCode, join: true, manual: true });
  });
  byId("syncNow").addEventListener("click", () => void synchronize({ manual: true }));
  showCode.addEventListener("click", () => {
    codeBox.hidden = !codeBox.hidden;
    showCode.setAttribute("aria-expanded", String(!codeBox.hidden));
    showCode.textContent = codeBox.hidden ? uiText("اعرض رمز الربط", "Show link code") : uiText("أخفِ رمز الربط", "Hide link code");
    codeField.value = codeBox.hidden ? "" : code;
  });
  byId("syncCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code);
      message("الرمز اتنسخ. استخدمه على جهازك الآخر.", "Code copied. Use it on your other device.");
    } catch {
      codeField.focus();
      codeField.select();
    }
  });
  byId("syncDisconnect").addEventListener("click", () => {
    try {
      localStorage.removeItem(key);
      localStorage.removeItem(timeKey);
    } catch { return showError(new Error("device_storage")); }
    clearTimeout(timer);
    code = cachedClient = lastSent = undefined;
    pendingApply = false;
    message("تم فصل الجهاز. إنجازك الموجود على الجهاز محفوظ.", "This device was unlinked. Your local progress is saved.");
    refresh();
  });

  refresh();
  if (code) {
    try {
      const time = Number(localStorage.getItem(timeKey));
      if (time > 0) showSaved(time);
    } catch {}
    schedule(0);
  }
  window.addEventListener("online", () => schedule(0));
  window.addEventListener("steplearn:progress-saved", () => schedule());
  window.addEventListener("steplearn:stars-changed", () => schedule());
  window.addEventListener("steplearn:viewchange", () => schedule(pendingApply ? 0 : 1300));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") schedule(0);
  });
  setInterval(() => { if (code && document.visibilityState === "visible") void synchronize(); }, 45_000);
}
