const preferenceKey = "learnstep-local-tutor";
const availability = new EventTarget();
const requests = new Map();
let enabled = false;
let state = "off";
let progress;
let worker;
let startup;
let requestId = 0;
let draining = false;
let generation = 0;
const queue = [];
let activeNarration;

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

function send(data, timeout, onChoice, current = () => true) {
  return new Promise(resolve => {
    const id = ++requestId;
    let partialChoice = null;
    const sender = worker;
    let interrupted = false;
    const interrupt = () => {
      if (interrupted || sender !== worker) return;
      interrupted = true;
      try { sender.postMessage({ cancel: id }); } catch {}
    };
    const watcher = data.compose ? setInterval(() => { if (!current()) interrupt(); }, 350) : null;
    if (data.compose) activeNarration = { id, interrupt };
    const timer = setTimeout(() => {
      // A slow optional narration must not undo a choice the model already made.
      if (partialChoice !== null) finish({ choice: partialChoice, timedOut: true });
      closeWorker();
      publish(enabled ? (partialChoice === null ? "failed" : "standby") : "off");
    }, timeout);
    function finish(result) {
      if (result.partial) {
        if (Number.isInteger(result.choice) && result.choice >= 0 && result.choice < 3) {
          partialChoice = result.choice;
          onChoice?.(partialChoice);
        }
        return;
      }
      clearTimeout(timer);
      if (watcher !== null) clearInterval(watcher);
      if (activeNarration?.id === id) activeNarration = undefined;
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

function enqueue(assessment, compose, options = {}) {
  if (!enabled || state === "failed") return Promise.resolve(null);
  return new Promise(resolve => {
    // Drop stale work first; bound the amount of on-device inference waiting.
    for (let index = queue.length - 1; index >= 0; index--) {
      if (!queue[index].current()) queue.splice(index, 1)[0].resolve(null);
    }
    if (queue.length >= 3) queue.shift().resolve(null);
    const job = { assessment, compose, resolve, generation, current: options.current || (() => true), onChoice: options.onChoice };
    if (assessment.purpose === "hint" || assessment.purpose === "detail") {
      // Interactive help takes priority over the optional wording pass.
      activeNarration?.interrupt();
      queue.unshift(job);
    } else queue.push(job);
    void drain();
  });
}

async function drain() {
  if (draining) return;
  draining = true;
  try {
    while (queue.length) {
      const job = queue.shift();
      const current = () => enabled && job.generation === generation && job.current();
      let answer = null;
      try {
        if (current() && state !== "failed" && await load() && current() && worker) {
          const activeWorker = worker;
          const result = await send({ assessment: job.assessment, ...(job.compose ? { compose: true } : {}) },
            job.compose ? 65_000 : 22_000, choice => { if (current()) job.onChoice?.(choice); }, current);
          if (current() && (worker === activeWorker || result.timedOut) && !result.failed &&
              Number.isInteger(result.choice) && result.choice >= 0 && result.choice < 3) {
            answer = result;
          }
        }
      } catch {}
      job.resolve(answer);
    }
  } finally { draining = false; }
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
    generation++;
    for (const job of queue.splice(0)) job.resolve(null);
    closeWorker();
    publish("off");
  },
  async assess(assessment, options) { return (await enqueue(assessment, false, options))?.choice ?? null; },
  compose(assessment, options) { return enqueue(assessment, true, options); }
};

const button = document.getElementById("localTutorToggle");
const status = document.getElementById("localTutorStatus");
if (button && status) {
  const messages = {
    off: "يحتاج إلى تنزيل نحو ١٦٠ ميجابايت أول مرة. يختار التلميحات ويشرح النتائج ويحلّل تقدّمك داخل هذا المتصفح.",
    standby: "مفعّل. يُجهّز النموذج عند طلب مساعدة أو تقييم.",
    loading: "جارٍ تجهيز النموذج على جهازك…",
    ready: "جاهز للتلميحات وشرح النتائج وتحليل التقدّم داخل المتصفح.",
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
