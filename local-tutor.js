const preferenceKey = "learnstep-local-tutor";
const availability = new EventTarget();
const requests = new Map();
let enabled = false;
let state = "off";
let progress;
let worker;
let startup;
let requestId = 0;
let assessing = false;

try { enabled = localStorage.getItem(preferenceKey) === "on"; } catch {}
if (enabled) state = "standby";

function publish(next, percentage) {
  state = next;
  progress = percentage;
  availability.dispatchEvent(new Event("change"));
}

function remember(value) {
  enabled = value;
  try { localStorage.setItem(preferenceKey, value ? "on" : "off"); } catch {}
}

function closeWorker() {
  worker?.terminate();
  worker = undefined;
  startup = undefined;
  for (const finish of requests.values()) finish({ failed: true });
  requests.clear();
}

function send(data, timeout) {
  return new Promise(resolve => {
    const id = ++requestId;
    const timer = setTimeout(() => {
      closeWorker();
      publish(enabled ? "failed" : "off");
    }, timeout);
    function finish(result) {
      clearTimeout(timer);
      requests.delete(id);
      resolve(result);
    }
    requests.set(id, finish);
    try {
      worker.postMessage({ id, ...data });
    } catch {
      finish({ failed: true });
    }
  });
}

async function load() {
  if (startup) return startup;
  publish("loading");
  try {
    worker = new Worker(new URL("./local-tutor-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      if (Number.isFinite(data.progress) && state === "loading") publish("loading", data.progress);
      requests.get(data.id)?.(data);
    };
    const activeWorker = worker;
    worker.onerror = event => {
      event.preventDefault();
      if (worker !== activeWorker) return;
      closeWorker();
      publish(enabled ? "failed" : "off");
    };
    startup = send({}, 180_000).then(result => {
      if (worker !== activeWorker) return false;
      if (result.failed) {
        closeWorker();
        publish(enabled ? "failed" : "off");
        return false;
      }
      publish("ready");
      return true;
    });
    return startup;
  } catch {
    closeWorker();
    publish("failed");
    return false;
  }
}

export const localTutor = {
  get enabled() { return enabled; },
  get state() { return state; },
  get progress() { return progress; },
  subscribe(listener) { availability.addEventListener("change", listener); },
  enable() {
    remember(true);
    return load();
  },
  disable() {
    remember(false);
    closeWorker();
    publish("off");
  },
  async assess(assessment) {
    if (!enabled || assessing || state === "failed") return null;
    assessing = true;
    try {
      if (!await load() || !enabled || !worker) return null;
      const activeWorker = worker;
      const { choice, failed } = await send({ assessment }, 22_000);
      if (failed && enabled && !worker) publish("failed");
      return worker === activeWorker && Number.isInteger(choice) && choice >= 0 && choice < 3 ? choice : null;
    } catch {
      return null;
    } finally {
      assessing = false;
    }
  }
};

const button = document.getElementById("localTutorToggle");
const status = document.getElementById("localTutorStatus");
if (button && status) {
  const messages = {
    off: "يحتاج إلى تنزيل نحو ١٦٠ ميجابايت أول مرة. يُحلّل محاولتك داخل هذا المتصفح.",
    standby: "مفعّل. يُجهّز النموذج عند تقييم أول محاولة.",
    loading: "جارٍ تجهيز النموذج على جهازك…",
    ready: "جاهز لتقييم المحاولات داخل المتصفح.",
    failed: "تعذّر تشغيل النموذج. يمكنك إعادة المحاولة ومتابعة الدرس بالتلميحات المتاحة."
  };
  function render() {
    button.textContent = state === "failed" ? "أعد تحميل النموذج" : enabled ? "أوقف النموذج المحلي" : "فعّل النموذج المحلي";
    button.setAttribute("aria-pressed", String(enabled && state !== "failed"));
    status.textContent = state === "loading" && Number.isFinite(progress)
      ? `جارٍ تنزيل النموذج… ${progress.toLocaleString("ar-EG")}٪` : messages[state];
  }
  button.addEventListener("click", () => {
    if (enabled && state !== "failed") localTutor.disable();
    else void localTutor.enable();
  });
  localTutor.subscribe(render);
  render();
}
