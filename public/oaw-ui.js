import { createAgentRuntime, DEFAULT_MODEL, modelConfiguration, modelConfigured, setModelConfiguration } from "./oaw-runtime.js";

const mount = document.getElementById("open-agentic-web");
if (mount) initialize(mount);

function initialize(target) {
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = new URL("./oaw.css", import.meta.url);
  document.head.append(style);

  const open = document.createElement("button");
  open.type = "button";
  open.id = "oaw-open";
  open.className = "quiet";
  open.setAttribute("aria-haspopup", "dialog");
  open.textContent = "النموذج والشبكات المتوافقة";
  target.append(open);

  const shell = document.createElement("div");
  shell.innerHTML = `
    <dialog class="oaw-dialog" id="oaw-dialog" aria-labelledby="oaw-title">
      <header>
        <h2 id="oaw-title" tabindex="-1">النموذج والشبكات المتوافقة</h2>
        <button id="oaw-close" type="button">إغلاق</button>
      </header>
      <section class="oaw-settings" aria-labelledby="oaw-config-title">
        <h3 id="oaw-config-title">إعداد النموذج</h3>
        <p>فعّل التلميح الاختياري في الدرس واستدعاء الشبكات. يبقى المفتاح في هذه الصفحة حتى إغلاقها أو مسحه.</p>
        <form id="oaw-model-form">
          <label>عنوان مزوّد الاستدلال
            <input id="oaw-model-router" type="url" inputmode="url" dir="ltr" required autocomplete="off">
          </label>
          <label>اسم النموذج
            <input id="oaw-model-name" type="text" dir="ltr" maxlength="140" required autocomplete="off" spellcheck="false">
          </label>
          <label>مفتاح API
            <input id="oaw-model-key" type="password" dir="ltr" maxlength="2048" autocomplete="off">
          </label>
          <label class="oaw-check"><input id="oaw-model-keyless" type="checkbox"> المزوّد يعمل دون مفتاح</label>
          <div class="oaw-buttons">
            <button id="oaw-model-save" class="oaw-primary" type="submit">تفعيل النموذج</button>
            <button id="oaw-model-clear" type="button" hidden>مسح الإعدادات</button>
          </div>
          <p id="oaw-model-status" role="status" class="oaw-status"></p>
        </form>
      </section>
      <details id="oaw-peer-settings" class="oaw-settings">
        <summary>استخدام شبكة متوافقة</summary>
        <p>تعمل الشبكة داخل المتصفح باستدلال مزوّدك. اكتب الطلب الذي تريد مشاركته وتجنّب الشيفرة الخاصة والبيانات الشخصية.</p>
        <form id="oaw-peer-form">
          <label>عنوان الشبكة المنتهي باسمها
            <input id="oaw-peer-url" type="url" inputmode="url" dir="ltr" placeholder="https://example.org/agents/guide" required autocomplete="off">
          </label>
          <label>الطلب
            <textarea id="oaw-peer-request" dir="auto" rows="3" maxlength="1600" required></textarea>
          </label>
          <div class="oaw-buttons">
            <button id="oaw-peer-run" class="oaw-primary" type="submit">تشغيل الشبكة</button>
            <button id="oaw-peer-cancel" type="button" hidden>إيقاف الطلب</button>
          </div>
          <p id="oaw-peer-status" role="status" class="oaw-status"></p>
          <output id="oaw-peer-result" dir="auto" hidden></output>
          <details id="oaw-peer-trace" hidden>
            <summary>سجل التنفيذ</summary>
            <ul id="oaw-peer-trace-list"></ul>
          </details>
        </form>
      </details>
      <a class="oaw-manifest" href="/agent-manifest.json" target="_blank" rel="noopener">ملف اكتشاف شبكة Learn Step</a>
    </dialog>
    <dialog class="oaw-dialog oaw-consent" id="oaw-consent" aria-labelledby="oaw-consent-title" aria-describedby="oaw-consent-purpose">
      <h2 id="oaw-consent-title" tabindex="-1">الموافقة على الاتصال</h2>
      <p id="oaw-consent-purpose"></p>
      <p id="oaw-consent-origin" dir="ltr"></p>
      <pre id="oaw-consent-arguments" dir="auto" hidden></pre>
      <form class="oaw-buttons" method="dialog">
        <button id="oaw-consent-deny" value="deny">رفض</button>
        <button id="oaw-consent-allow" class="oaw-primary" value="allow">سماح لهذه المرة</button>
      </form>
    </dialog>
  `;
  document.body.append(shell);

  const element = (id) => shell.querySelector("#oaw-" + id);
  const dialog = element("dialog");
  const modelStatus = element("model-status");
  const peerStatus = element("peer-status");
  const peerResult = element("peer-result");
  const peerTrace = element("peer-trace");
  const peerTraceList = element("peer-trace-list");
  const router = element("model-router");
  const model = element("model-name");
  const key = element("model-key");
  const keyless = element("model-keyless");
  router.value = DEFAULT_MODEL.router;
  model.value = DEFAULT_MODEL.model;
  let peerAbort;

  function showStatus(node, message, failed = false) {
    node.textContent = message;
    node.classList.toggle("oaw-error", failed);
  }

  function consent({ origin, purpose, arguments: args, signal }) {
    const review = element("consent");
    const argumentsNode = element("consent-arguments");
    element("consent-purpose").textContent = purpose;
    element("consent-origin").textContent = origin;
    argumentsNode.hidden = args === undefined;
    argumentsNode.textContent = args === undefined ? "" : JSON.stringify(args, null, 2);
    review.returnValue = "deny";
    return new Promise((resolve) => {
      const cancel = () => { if (review.open) review.close("deny"); };
      review.addEventListener("close", () => {
        signal.removeEventListener("abort", cancel);
        resolve(review.returnValue === "allow");
      }, { once: true });
      signal.addEventListener("abort", cancel, { once: true });
      review.showModal();
      element("consent-title").focus();
    });
  }

  const runtime = createAgentRuntime({
    consent,
    trace(event) {
      if (event.kind === "error") showStatus(peerStatus, event.message, true);
      const value = [event.purpose || event.name || "خطأ", event.origin || event.message].filter(Boolean).join(" · ");
      const item = document.createElement("li");
      item.textContent = value;
      peerTraceList.append(item);
      peerTrace.hidden = false;
    }
  });

  open.addEventListener("click", () => {
    dialog.showModal();
    element("title").focus();
  });
  element("close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => peerAbort?.abort());

  element("model-form").addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      setModelConfiguration({ router: router.value, model: model.value, key: key.value, keyless: keyless.checked });
      key.value = "";
      const current = modelConfiguration();
      showStatus(modelStatus, `النموذج محدد: ${current.model} · ${new URL(current.endpoint).origin}`);
      element("model-clear").hidden = false;
    } catch (error) {
      showStatus(modelStatus, error.message, true);
    }
  });

  element("model-clear").addEventListener("click", () => {
    setModelConfiguration(null);
    key.value = "";
    keyless.checked = false;
    router.value = DEFAULT_MODEL.router;
    model.value = DEFAULT_MODEL.model;
    element("model-clear").hidden = true;
    showStatus(modelStatus, "مُسحت إعدادات هذه الصفحة.");
  });

  element("peer-cancel").addEventListener("click", () => peerAbort?.abort());
  element("peer-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (peerAbort) return;
    if (!modelConfigured()) {
      showStatus(peerStatus, "فعّل النموذج قبل تشغيل الشبكة.", true);
      return;
    }
    const run = element("peer-run");
    const cancel = element("peer-cancel");
    const request = element("peer-request").value.trim();
    if (!request) {
      showStatus(peerStatus, "أدخل طلبًا قصيرًا للشبكة.", true);
      return;
    }
    peerAbort = new AbortController();
    run.disabled = true;
    cancel.hidden = false;
    peerResult.textContent = "";
    peerResult.hidden = true;
    peerTraceList.replaceChildren();
    peerTrace.hidden = true;
    showStatus(peerStatus, "يجري تشغيل الشبكة…");
    try {
      const output = await runtime.runPeer(element("peer-url").value, request, {
        signal: peerAbort.signal,
        onText(text) {
          peerResult.textContent = (peerResult.textContent + text).slice(0, 12000);
          peerResult.hidden = false;
        }
      });
      peerResult.textContent = output.text.slice(0, 12000);
      peerResult.hidden = false;
      showStatus(peerStatus, "وصل رد الشبكة. راجع سجل التنفيذ لتفاصيل الاستدعاءات.");
    } catch (error) {
      peerResult.textContent = "";
      peerResult.hidden = true;
      showStatus(peerStatus, error.message, true);
    } finally {
      peerAbort = null;
      run.disabled = false;
      cancel.hidden = true;
    }
  });
}
