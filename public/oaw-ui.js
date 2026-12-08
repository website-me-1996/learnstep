import { createAgentRuntime, DEFAULT_MODEL, learningSiteActions, modelConfiguration, modelConfigured, setModelConfiguration } from "./oaw-runtime.js?v=2";

const mount = document.getElementById("open-agentic-web");
if (mount) initialize(mount);

function initialize(target) {
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = new URL("./oaw.css?v=2", import.meta.url);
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
        <div class="oaw-buttons oaw-test-buttons">
          <button id="oaw-local-run" type="button">جرّب شبكة Learn Step</button>
          <button id="oaw-local-cancel" type="button" hidden>إيقاف الطلب</button>
        </div>
        <p id="oaw-local-status" role="status" class="oaw-status"></p>
        <output id="oaw-local-result" dir="auto" hidden></output>
        <details id="oaw-local-trace" hidden>
          <summary>سجل التنفيذ</summary>
          <ul id="oaw-local-trace-list"></ul>
        </details>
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
  const router = element("model-router");
  const model = element("model-name");
  const key = element("model-key");
  const keyless = element("model-keyless");
  router.value = DEFAULT_MODEL.router;
  model.value = DEFAULT_MODEL.model;
  let activeRun;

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
    actions: learningSiteActions,
    trace(event) {
      if (!activeRun) return;
      const { kind } = activeRun;
      const value = [event.purpose || event.name || "خطأ", event.origin || event.message].filter(Boolean).join(" · ");
      const item = document.createElement("li");
      item.textContent = value;
      element(kind + "-trace-list").append(item);
      element(kind + "-trace").hidden = false;
    }
  });

  function openSettings() {
    dialog.showModal();
    element("title").focus();
  }
  open.addEventListener("click", openSettings);
  document.getElementById("siteModelSettings")?.addEventListener("click", openSettings);
  element("close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => activeRun?.controller.abort());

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

  async function runNetwork(kind, execute) {
    if (activeRun) return;
    const status = element(kind + "-status");
    if (!modelConfigured()) {
      showStatus(status, "فعّل النموذج قبل تشغيل الشبكة.", true);
      return;
    }
    const cancel = element(kind + "-cancel");
    const result = element(kind + "-result");
    const controller = new AbortController();
    activeRun = { kind, controller };
    const actions = [element("local-run"), element("peer-run")];
    for (const button of actions) button.disabled = true;
    cancel.hidden = false;
    result.textContent = "";
    result.hidden = true;
    element(kind + "-trace-list").replaceChildren();
    element(kind + "-trace").hidden = true;
    showStatus(status, "يجري تشغيل الشبكة…");
    try {
      const output = await execute({
        signal: controller.signal,
        onText(text) {
          result.textContent = (result.textContent + text).slice(0, 12000);
          result.hidden = false;
        }
      });
      result.textContent = output.text.slice(0, 12000);
      result.hidden = false;
      showStatus(status, "وصل رد الشبكة. راجع سجل التنفيذ لتفاصيل الاستدعاءات.");
    } catch (error) {
      result.textContent = "";
      result.hidden = true;
      showStatus(status, error.message, !controller.signal.aborted);
    } finally {
      activeRun = null;
      for (const button of actions) button.disabled = false;
      cancel.hidden = true;
    }
  }

  element("local-cancel").addEventListener("click", () => activeRun?.controller.abort());
  element("peer-cancel").addEventListener("click", () => activeRun?.controller.abort());
  element("local-run").addEventListener("click", () => {
    void runNetwork("local", options => runtime.runLocal(
      "راجع المسارات المتاحة في Learn Step، واقترح تمرين HTML واحدًا قصيرًا لمتعلّم يبدأ من الصفر.",
      options
    ));
  });
  element("peer-form").addEventListener("submit", event => {
    event.preventDefault();
    const request = element("peer-request").value.trim();
    if (!request) {
      showStatus(element("peer-status"), "أدخل طلبًا قصيرًا للشبكة.", true);
      return;
    }
    void runNetwork("peer", options => runtime.runPeer(element("peer-url").value, request, options));
  });
}
