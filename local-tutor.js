import { uiNumber, uiText } from "./site-preferences.js";

import { recommendTutor, localTutorProfiles as tutorModels, advancedTutorAvailable, advancedTutorResourceIssue, tutorRoleAllows } from "./tutor-models.js";
import {isPublishedModelOrigin} from "./model-asset-paths.js";

const modelKey = "learnstep-tutor-profile";
let profile = "light";
const preferenceKey = "learnstep-local-tutor";
function downloadKey() {
  return "learnstep-local-tutor-downloaded-v1" + (profile === "light" ? "" : "-" + profile);
}
const availability = new EventTarget();
const requests = new Map();
let enabled = false;
let downloaded = false;
let state = "off";
let progress;
let worker;
let startup;
let cancelStartup;
let requestId = 0;
let draining = false;
let generation = 0;
const queue = [];
let activeNarration;
let workerFactory;
let lastFailure;
let idleTimer;
// Keep cached weights on disk, but release the model runtime after inactivity.
const IDLE_MS=Object.freeze({light:300_000,balanced:180_000,advanced:120_000});
function clearIdle(){clearTimeout(idleTimer);idleTimer=undefined;}
function scheduleIdle(){
  clearIdle();
  if(!enabled||state!=="ready"||!worker||draining||queue.length||requests.size)return;
  const sender=worker,version=generation;
  idleTimer=setTimeout(()=>{
    idleTimer=undefined;
    if(sender!==worker||version!==generation||draining||queue.length||requests.size||state!=="ready")return;
    closeWorker();publish(enabled?"standby":"off");
  },IDLE_MS[profile]);
}
function fail(reason){lastFailure=reason;publish(enabled?"failed":"off");}

try {
  const savedProfile=localStorage.getItem(modelKey);
  const pausedAdvanced=savedProfile==="advanced"&&!advancedTutorAvailable(globalThis.location?.origin);
  if(savedProfile==="balanced"||(savedProfile==="advanced"&&!pausedAdvanced)) profile=savedProfile;
  // Never transfer a saved advanced opt-in to another model automatically.
  enabled = !pausedAdvanced && profile!=="advanced" && localStorage.getItem(preferenceKey) === "on";
  if(pausedAdvanced||profile==="advanced"){
    localStorage.setItem(preferenceKey,"off");
    if(pausedAdvanced)localStorage.setItem(modelKey,"light");
  }
  downloaded = localStorage.getItem(downloadKey()) === "yes";
} catch {}
if (enabled) state = "standby";

function publish(next, percentage) {
  if (next === state && percentage === progress) return;
  if (next === "ready" || next === "failed") {
    downloaded = next === "ready";
    try {
      if (downloaded) localStorage.setItem(downloadKey(), "yes");
      else localStorage.removeItem(downloadKey());
    } catch {}
  }
  state = next;
  progress = percentage;
  availability.dispatchEvent(new Event("change"));
}

function remember(value) {
  enabled = value;
  try { localStorage.setItem(preferenceKey, value ? "on" : "off"); } catch {}
}

function closeWorker() {
  clearIdle();
  worker?.terminate();
  worker = undefined;
  startup = undefined;
  const cancel = cancelStartup;
  cancelStartup = undefined;
  cancel?.(false);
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
    // Cancellation covers ranking as well as generation. A forward pass may
    // not yield to the worker's message loop; terminate stale work instead.
    const watcher = data.assessment ? setInterval(() => {
      let valid=false;try{valid=current();}catch{}
      if(!valid&&sender===worker){
        finish({failed:true,cancelled:true});
        closeWorker();publish(enabled?"standby":"off");
      }
    },350) : null;
    if (data.compose) activeNarration = { id, interrupt };
    const timer = setTimeout(() => {
      // A slow optional narration must not undo a choice the model already made.
      if (partialChoice !== null) finish({ choice: partialChoice, timedOut: true });
      if(sender!==worker)return;
      closeWorker();
      if(partialChoice===null)fail("timeout");
      else publish(enabled ? "standby" : "off");
    }, timeout);
    function finish(result) {
      if (!requests.has(id)) return;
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
  if (!enabled || !tutorRoleAllows(profile,assessment) || (options.current && !options.current())) return Promise.resolve(null);
  clearIdle();
  if (state === "failed") {
    if (!options.retryOnFailed) return Promise.resolve(null);
    closeWorker();
    publish("standby");
  }
  return new Promise(resolve => {
    // Drop stale work first; bound the amount of on-device inference waiting.
    for (let index = queue.length - 1; index >= 0; index--) {
      if (!queue[index].current()) queue.splice(index, 1)[0].resolve(null);
    }
    if (queue.length >= 3) queue.shift().resolve(null);
    const job = { assessment, compose, resolve, generation, current: options.current || (() => true), onChoice: options.onChoice };
    if (assessment.purpose === "hint" || assessment.purpose === "detail" || assessment.purpose === "error") {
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
          if(result.failed&&!result.cancelled&&worker===activeWorker){closeWorker();fail("inference_failed");}
          if (current() && (worker === activeWorker || result.timedOut) && !result.failed &&
              Number.isInteger(result.choice) && result.choice >= 0 && result.choice < 3) {
            answer = result;
          }
        }
      } catch {}
      job.resolve(answer);
    }
  } finally { draining = false;scheduleIdle(); }
}

// Capture the real service worker container for this preparation. Registration
// is shared across retries; switching profiles cancels the model startup, not
// the browser's origin-wide installation. Never wait for an unbounded ready.
let runtimePreparation;
function prepareOfflineRuntime(){
  const serviceWorker=globalThis.navigator?.serviceWorker;
  if(!isPublishedModelOrigin(globalThis.location?.origin)||!serviceWorker||globalThis.navigator.onLine===false)return;
  if(runtimePreparation)return runtimePreparation;
  const pending=(async()=>{
    let timeout;
    try{
      await Promise.race([
        (async()=>{
          await serviceWorker.register("/tutor-offline-sw.js",{scope:"/"});
          await serviceWorker.ready;
          if(!serviceWorker.controller)await new Promise(resolve=>{
            const done=()=>{clearTimeout(timer);serviceWorker.removeEventListener("controllerchange",done);resolve();};
            const timer=setTimeout(done,3000);
            serviceWorker.addEventListener("controllerchange",done,{once:true});
            if(serviceWorker.controller)done();
          });
        })(),
        new Promise(resolve=>{timeout=setTimeout(resolve,11000);})
      ]);
    }catch{console.warn("learnstep_model_download","offline_runtime_unavailable");}
    finally{clearTimeout(timeout);}
  })();
  runtimePreparation=pending;
  void pending.then(()=>{if(runtimePreparation===pending)runtimePreparation=undefined;});
  return pending;
}
async function load() {
  if(profile==="advanced"&&!advancedTutorAvailable(globalThis.location?.origin)){localTutor.disable();return false;}
  if (startup) return startup;
  publish("loading");
  const currentGeneration=generation;
  let settle;
  const pending=new Promise(resolve=>{settle=resolve;});
  startup=pending;
  cancelStartup=settle;
  const start=async()=>{
    try{
      if(profile==="advanced"){
        if(!advancedTutorAvailable(globalThis.location?.origin)){fail("advanced_unavailable");return false;}
        let free;
        try{const e=await navigator.storage?.estimate();if(Number.isFinite(e?.quota)&&Number.isFinite(e?.usage))free=e.quota-e.usage;}catch{}
        if(currentGeneration!==generation||!enabled)return false;
        const issue=advancedTutorResourceIssue(navigator,free);
        if(issue){fail("advanced_"+issue);return false;}
      }
      const preparation=prepareOfflineRuntime();
      if(preparation)await preparation;
      if(currentGeneration!==generation||!enabled)return false;
      worker = workerFactory ? workerFactory() : new Worker(new URL("./local-tutor-worker.js", import.meta.url), { type: "module" });
      const activeWorker=worker;
      worker.onmessage=({data})=>{
        if(worker!==activeWorker)return;
        if(Number.isFinite(data.progress)&&state==="loading")publish("loading",data.progress);
        if(data.failed)console.warn("learnstep_model_failure",profile,data.stage||"unknown",data.reason||"unknown");
        requests.get(data.id)?.(data);
      };
      worker.onerror=event=>{
        event.preventDefault();
        if(worker!==activeWorker)return;
        console.warn("learnstep_model_failure",profile,"worker_start","worker_error");
        closeWorker();fail("worker_error");
      };
      const result=await send({profile},profile==="advanced"?900_000:profile==="balanced"?600_000:180_000);
      if(worker!==activeWorker)return false;
      if(result.failed){closeWorker();fail("model_load_failed");return false;}
      if(startup===pending)cancelStartup=undefined;
      lastFailure=undefined;publish("ready");scheduleIdle();return true;
    }catch(error){
      if(currentGeneration===generation){
        console.warn("learnstep_model_startup",error?.name||"Error");
        closeWorker();fail("startup_failed");
      }
      return false;
    }
  };
  void start().then(settle,()=>settle(false));
  return pending;
}

export const localTutor = {
  // Angular supplies the prebuilt worker; Vite retains its bundled URL.
  configureWorker(factory) { workerFactory = factory; },
  get lastFailure() { return lastFailure; },
  get enabled() { return enabled; },
  get state() { return state; },
  get progress() { return progress; },
  get profile() { return profile; },
  get downloaded() { return downloaded; },
  subscribe(listener) {
    availability.addEventListener("change", listener);
    return () => availability.removeEventListener("change", listener);
  },
  selectModel(value) {
    if (!Object.hasOwn(tutorModels, value) || (value==="advanced"&&!advancedTutorAvailable(globalThis.location?.origin))) return false;
    localTutor.disable();
    profile = value;
    downloaded = false;
    let saved = false;
    try {
      localStorage.setItem(modelKey, profile);
      downloaded = localStorage.getItem(downloadKey()) === "yes";
      saved = true;
    } catch { /* Keep the selection in memory for this session. */ }
    availability.dispatchEvent(new Event("change"));
    return saved;
  },
  enable() {
    if(profile==="advanced"&&!advancedTutorAvailable(globalThis.location?.origin)){localTutor.disable();return Promise.resolve(false);}
    remember(true);
    if(state==="failed")closeWorker();
    // Explicit preparation also refreshes the idle deadline.
    if(state==="ready")scheduleIdle();
    return load();
  },
  disable() {
    remember(false);
    generation++;
    lastFailure=undefined;
    for (const job of queue.splice(0)) job.resolve(null);
    closeWorker();
    publish("off");
  },
  async assess(assessment, options) { return (await enqueue(assessment, false, options))?.choice ?? null; },
  compose(assessment, options) { return enqueue(assessment, true, options); }
};

const trigger = document.getElementById("localTutorToggle");
const dialog = document.getElementById("localTutorDialog");
if (trigger && dialog) {
  const status = document.getElementById("localTutorStatus");
  const action = document.getElementById("localTutorAction");
  const label = document.getElementById("localTutorActionLabel");
  const deactivate = document.getElementById("localTutorDeactivate");
  const ring = document.getElementById("localTutorRingText");
  const percentage = document.getElementById("localTutorPercentage");
  const indicator = document.getElementById("localTutorDownload");
  const messages = {

    standby: ["النموذج مفعّل. جهّزه الآن أو اطلب تلميحًا من الدرس.", "The model is enabled. Prepare it here or request a lesson hint."],
    loading: ["جارٍ تجهيز النموذج على جهازك…", "Preparing the model on your device…"],
    ready: ["جاهز للتلميحات وشرح النتائج وتحليل التقدّم.", "Ready to give hints, explain results, and review your progress."],
    failed: ["تعذّر تشغيل النموذج. تقدر تعيد التحميل أو توقفه وتكمل بالتلميحات الجاهزة.", "The model could not start. You can retry downloading or turn it off to continue with built-in hints."]
  };
  const captions = {
    off: ["حمّل النموذج", "Download model"],
    standby: ["المدرّب المحلي", "Local coach"],
    loading: ["جارٍ التحميل", "Downloading"],
    ready: ["النموذج جاهز", "Model ready"],
    failed: ["أعد التحميل", "Retry download"]
  };
  const select = document.getElementById("modelChoice");
  if (select) {
    document.getElementById("modelLabel").textContent = uiText("نموذج التدريب", "Coaching model");
    for (const [key, model] of Object.entries(tutorModels)) {
      const paused=key==="advanced"&&!advancedTutorAvailable(globalThis.location?.origin);
      const option=new Option(model.name + " · ~" + model.megabytes + " MB"+(paused?" · "+uiText("قريبًا","Coming soon"):""),key);
      option.disabled=paused;
      select.add(option);
    }
    select.value = profile;
    select.onchange = () => {
      localTutor.selectModel(select.value);
      select.value=profile;
      render();
    };
  }
  async function suggest() {
    let free;
    try {
      const space = await navigator.storage.estimate();
      free = space.quota - space.usage;
    } catch {}
    const suggestion = document.getElementById("modelSuggestion");
    if (!suggestion) return;
    const model = tutorModels[recommendTutor(navigator, free)];
    suggestion.textContent = uiText("المقترح لجهازك حسب الموارد المتاحة", "Suggested for this device")
      + " · " + model.name + uiText(". لو التشغيل بطيء اختار SmolLM2.", ". Choose SmolLM2 if responses are slow.");
  }
  function render() {
    const size = tutorModels[profile].megabytes;
    messages.off = downloaded
      ? ["سبق تنزيل النموذج. تقدر تفعّله تاني.", "Previously downloaded. You can enable it again."]
      : ["التحميل الأول حوالي " + uiNumber(size) + " ميجابايت.", "First download is about " + size + " MB."];
    if (select) select.disabled = state === "loading";
    const loading = state === "loading";
    const amount = loading && Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : null;
    const caption = uiText(...captions[state]);
    const ringCopy = `${caption} • ${caption} •`;
    trigger.dataset.tutorState = state;
    trigger.dataset.tutorReady = String(state === "ready" || (state === "standby" && downloaded));
    trigger.dataset.hasProgress = String(amount !== null);
    trigger.title = caption;
    trigger.setAttribute("aria-label", amount === null ? caption : `${caption} ${uiNumber(amount)}%`);
    if (ring.textContent !== ringCopy) ring.textContent = ringCopy;
    percentage.hidden = amount === null;
    percentage.textContent = amount === null ? "" : `${uiNumber(amount)}%`;
    indicator.hidden = !loading;
    if (amount === null) indicator.removeAttribute("value");
    else indicator.value = amount;
    deactivate.hidden = state !== "standby" && state !== "failed";
    deactivate.textContent = uiText("أوقف النموذج المحلي", "Turn off on-device model");
    label.textContent = state === "standby" ? uiText("جهّز النموذج الآن", "Prepare the model")
      : state === "failed" ? uiText("أعد تحميل النموذج", "Retry download")
      : loading ? uiText("أوقف التحميل", "Cancel download")
      : state === "ready" ? uiText("أوقف النموذج المحلي", "Turn off the model")
      : uiText("حمّل النموذج المحلي", "Download the model");
    status.textContent = amount === null ? uiText(...messages[state])
      : uiText(`جارٍ تنزيل النموذج… ${uiNumber(amount)}٪`, `Downloading the model… ${uiNumber(amount)}%`);
  }
  trigger.addEventListener("click", () => {
    dialog.showModal();
    if (select) void suggest();
    document.getElementById("localTutorTitle").focus();
  });
  action.addEventListener("click", () => {
    if (state === "loading" || state === "ready") localTutor.disable();
    else void localTutor.enable();
  });
  deactivate.addEventListener("click", () => localTutor.disable());
  localTutor.subscribe(render);
  render();
}
