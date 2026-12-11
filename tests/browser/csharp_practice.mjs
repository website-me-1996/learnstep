import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {}

  const candidates = [];
  if (process.env.PLAYWRIGHT_PATH) candidates.push(process.env.PLAYWRIGHT_PATH);
  if (process.env.LOCALAPPDATA) {
    const npxRoot = path.join(process.env.LOCALAPPDATA, "npm-cache", "_npx");
    if (fs.existsSync(npxRoot)) {
      for (const entry of fs.readdirSync(npxRoot)) {
        candidates.push(path.join(npxRoot, entry, "node_modules", "playwright", "index.mjs"));
      }
    }
  }
  if (process.env.APPDATA) {
    candidates.push(path.join(process.env.APPDATA, "npm", "node_modules", "playwright", "index.mjs"));
  }
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return await import(pathToFileURL(candidate).href);
    }
  }
  throw new Error("Playwright package not found. Install playwright or set PLAYWRIGHT_PATH.");
}

function findBrowserExecutable() {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) {
    return process.env.CHROMIUM_PATH;
  }
  const cacheDirs = [
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "ms-playwright"),
    process.env.HOME && path.join(process.env.HOME, ".cache", "ms-playwright")
  ].filter(Boolean);
  for (const dir of cacheDirs) {
    if (!fs.existsSync(dir)) continue;
    const entries = fs.readdirSync(dir).sort().reverse();
    for (const entry of entries) {
      if (entry.startsWith("chromium_headless_shell-")) {
        const winExe = path.join(dir, entry, "chrome-headless-shell-win64", "chrome-headless-shell.exe");
        const linuxExe = path.join(dir, entry, "chrome-headless-shell-linux", "chrome-headless-shell");
        if (fs.existsSync(winExe)) return winExe;
        if (fs.existsSync(linuxExe)) return linuxExe;
      }
      if (entry.startsWith("chromium-")) {
        const winExe = path.join(dir, entry, "chrome-win64", "chrome.exe");
        const linuxExe = path.join(dir, entry, "chrome-linux", "chrome");
        if (fs.existsSync(winExe)) return winExe;
        if (fs.existsSync(linuxExe)) return linuxExe;
      }
    }
  }
  return undefined;
}

async function launchChromium(chromium) {
  try {
    return await chromium.launch();
  } catch {
    const executablePath = findBrowserExecutable();
    if (executablePath) return await chromium.launch({ executablePath });
    for (const channel of ["msedge", "chrome"]) {
      try {
        return await chromium.launch({ channel });
      } catch {}
    }
    throw new Error("No Chromium/Chrome/Edge executable available for Playwright.");
  }
}

async function ensureServer() {
  const external = process.env.LEARNSTEP_URL?.replace(/\/+$/, "");
  if (external) return { url: external, stop: async () => {} };

  const port = Number(process.env.PREVIEW_PORT || 4173);
  const url = `http://127.0.0.1:${port}`;
  const viteBin = path.resolve("node_modules", "vite", "bin", "vite.js");
  const child = fs.existsSync(viteBin)
    ? spawn(process.execPath, [viteBin, "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"]
      })
    : spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"],
        shell: process.platform === "win32"
      });

  let logs = "";
  child.stdout?.on("data", chunk => { logs += chunk.toString(); });
  child.stderr?.on("data", chunk => { logs += chunk.toString(); });

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`vite preview exited early (${child.exitCode}): ${logs}`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) {
        return {
          url,
          stop: async () => {
            if (child.exitCode !== null) return;
            if (process.platform === "win32") {
              spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
            } else {
              child.kill("SIGTERM");
            }
          }
        };
      }
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for vite preview at ${url}: ${logs}`);
}

async function submitPracticeCode(page, code, expectedKind, timeout = 90000) {
  await page.locator("#practiceCode").fill(code);
  await page.locator("#practiceRun").click();
  await page.waitForFunction(
    kind => {
      const el = document.getElementById("practiceFeedback");
      return el && el.dataset.kind === kind && el.textContent.trim().length > 0;
    },
    expectedKind,
    { timeout }
  );
  const text = await page.locator("#practiceFeedback").textContent();
  assert.doesNotMatch(text || "", /تجاوز مهلة|أخذ وقت أطول|time limit/i, `Unexpected timeout feedback: ${text}`);
  return text || "";
}

async function openMobileContext(browser, storage = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });
  await context.addInitScript(initial => {
    if (window.top === window && !sessionStorage.getItem("csharp-browser-seeded")) {
      localStorage.clear();
      for (const [k, v] of Object.entries(initial)) localStorage.setItem(k, v);
      sessionStorage.setItem("csharp-browser-seeded", "1");
    }
  }, storage);
  return context;
}

async function runTests() {
  const { chromium } = await loadPlaywright();
  const server = await ensureServer();
  const browser = await launchChromium(chromium);
  const errors = [];

  try {
    // =========================================================================
    // Scenario 1: Mobile viewport, Local Model OFF
    // - R1: ticket-receipt, passing-score, combined/workshop-registration pass
    // - R2: Hint & More specific hint work immediately via built-in fallback
    // - R3: Faulty syntax & logic pinpoint exact line/cause via built-in fallback
    // =========================================================================
    {
      const context = await openMobileContext(browser, { "learnstep-local-tutor": "off" });
      const page = await context.newPage();
      page.on("pageerror", err => errors.push(`Scenario 1 pageerror: ${err.message}`));

      await page.goto(`${server.url}/#practice/csharp/ticket-receipt`, { waitUntil: "domcontentloaded" });
      await page.locator("#practiceOptions button").first().waitFor({ state: "visible" });

      // Step 1 (choice)
      await page.locator("#practiceOptions button").first().click();
      await page.locator("#practiceNext").click();
      await page.locator("#practiceCode").waitFor({ state: "visible" });

      // Verify both hint stages work immediately without local model
      await page.locator("#practiceHint > summary").click();
      const hint1 = (await page.locator("#practiceHintText").textContent())?.trim() || "";
      assert.ok(hint1.length > 5, "Stage 1 built-in hint should be populated");
      assert.equal(await page.locator("#practiceHintText").getAttribute("data-model"), null);
      await page.locator("#practiceDetailHint > summary").click();
      const hint2 = (await page.locator("#practiceDetailHintText").textContent())?.trim() || "";
      assert.ok(hint2.length > 5 && hint2 !== hint1, "Stage 2 built-in hint should be populated and distinct");

      // Faulty syntax (missing semicolon) -> boots .NET WASM cleanly and pinpoints error
      await submitPracticeCode(page, "int total = quantity * 35", "retry", 120000);
      await page.locator("#practiceErrorPinpoint").waitFor({ state: "visible" });
      const syntaxPinpoint = (await page.locator("#practiceErrorPinpoint").textContent()) || "";
      assert.match(syntaxPinpoint, /int total = quantity \* 35|السطر|Line/i);
      assert.equal(await page.locator("#practiceErrorStatus").isVisible(), false);

      // Faulty logic (+ instead of *) -> pinpoints operator/line & preserves output-line text
      const logicFeedback = await submitPracticeCode(page, "int total = quantity + 35;", "retry", 45000);
      assert.match(logicFeedback, /أول اختلاف في سطر الناتج|output line/i);
      const logicPinpoint = (await page.locator("#practiceErrorPinpoint").textContent()) || "";
      assert.match(logicPinpoint, /quantity \+ 35|السطر|Line/i);

      // Valid C# code on ticket-receipt/total -> MUST pass without timeout
      await submitPracticeCode(page, "int total = quantity * 35;", "success", 45000);
      await page.locator("#practiceNext").click();

      // Step 3 (receipt)
      await submitPracticeCode(page, 'Console.WriteLine($"Total: {total}");', "success", 45000);
      console.log("✔ Mobile Scenario 1a: ticket-receipt syntax, logic, hints, and valid runs passed");

      // passing-score
      await page.goto(`${server.url}/#practice/csharp/passing-score`, { waitUntil: "domcontentloaded" });
      await page.locator("#practiceOptions button").first().waitFor({ state: "visible" });
      await page.locator("#practiceOptions button").first().click();
      await page.locator("#practiceNext").click();
      await submitPracticeCode(page, "bool passed = score >= 60;", "success", 45000);
      await page.locator("#practiceNext").click();
      await submitPracticeCode(page, 'if (passed) Console.WriteLine("Pass");\nelse Console.WriteLine("Try again");', "success", 45000);
      console.log("✔ Mobile Scenario 1b: passing-score passed");

      // combined/workshop-registration
      await page.goto(`${server.url}/#practice/combined/workshop-registration`, { waitUntil: "domcontentloaded" });
      await page.locator("#practiceOptions button").first().waitFor({ state: "visible" });
      await page.locator("#practiceOptions button").first().click();
      await page.locator("#practiceNext").click();
      await submitPracticeCode(page, "INSERT INTO Registrations (Name) VALUES (@name);", "success", 30000);
      await page.locator("#practiceNext").click();
      await submitPracticeCode(page, "Console.WriteLine(guest.Trim());", "success", 45000);
      console.log("✔ Mobile Scenario 1c: combined/workshop-registration passed");

      await context.close();
    }

    // =========================================================================
    // Scenario 2: Mobile viewport, Mocked Local-Model Worker ON
    // - R2: Both Hint and More specific hint invoke localTutor & set data-model="local"
    // - R3: Faulty logic invokes localTutor and displays tailored local explanation
    // =========================================================================
    {
      const context = await openMobileContext(browser, { "learnstep-local-tutor": "on" });
      await context.addInitScript(() => {
        if (window.top !== window) return;
        const OrigWorker = window.Worker;
        window.Worker = class WrappedWorker {
          constructor(url, options) {
            const urlText = String(url);
            if (!urlText.includes("local-tutor")) {
              return new OrigWorker(url, options);
            }
            this._listeners = new Set();
            this.onmessage = null;
            this.onerror = null;
          }
          addEventListener(type, fn) { if (type === "message") this._listeners.add(fn); }
          removeEventListener(type, fn) { if (type === "message") this._listeners.delete(fn); }
          _emit(data) {
            const event = { data };
            this.onmessage?.(event);
            for (const fn of this._listeners) fn(event);
          }
          postMessage(data) {
            if (data?.cancel !== undefined) return;
            if (!data?.assessment) {
              queueMicrotask(() => this._emit({ id: data.id, choice: null }));
              return;
            }
            const purpose = data.assessment.purpose;
            const stage = data.assessment.stage;
            queueMicrotask(() => {
              this._emit({ id: data.id, partial: true, choice: 1 });
              const text = purpose === "error"
                ? "في السطر الأول استخدمت الجمع + بدل الضرب لحساب total من quantity."
                : stage === 2
                  ? "في السطر الأول راجع العملية الحسابية بين quantity و 35 داخل total."
                  : "ابدأ بمراجعة العملية الحسابية المطلوبة لحساب total من quantity.";
              this._emit({ id: data.id, choice: 1, text });
            });
          }
          terminate() {}
        };
      });

      const page = await context.newPage();
      page.on("pageerror", err => errors.push(`Scenario 2 pageerror: ${err.message}`));

      await page.goto(`${server.url}/#practice/csharp/ticket-receipt`, { waitUntil: "domcontentloaded" });
      await page.locator("#practiceOptions button").first().waitFor({ state: "visible" });
      await page.locator("#practiceOptions button").first().click();
      await page.locator("#practiceNext").click();
      await page.locator("#practiceCode").waitFor({ state: "visible" });

      // Stage 1 hint -> data-model="local"
      await page.locator("#practiceHint > summary").click();
      await page.waitForFunction(() => document.getElementById("practiceHintText")?.dataset.model === "local", null, { timeout: 10000 });
      // Stage 2 hint -> data-model="local"
      await page.locator("#practiceDetailHint > summary").click();
      await page.waitForFunction(() => document.getElementById("practiceDetailHintText")?.dataset.model === "local", null, { timeout: 10000 });
      const statusText = (await page.locator("#practiceHintStatus").textContent()) || "";
      assert.match(statusText, /النموذج المحلي|local model/i);

      // Faulty logic with mocked local model -> pinpoint + tailored explanation + #practiceErrorStatus visible
      await submitPracticeCode(page, "int total = quantity + 35;", "retry", 120000);
      await page.locator("#practiceErrorPinpoint").waitFor({ state: "visible" });
      await page.locator("#practiceErrorStatus").waitFor({ state: "visible" });
      const feedback = (await page.locator("#practiceFeedback").textContent()) || "";
      assert.match(feedback, /أول اختلاف في سطر الناتج|output line/i);
      assert.match(feedback, /quantity|total|\+/);
      console.log("✔ Mobile Scenario 2: mocked local-model hints (stage 1 & 2) and error explanation passed");

      await context.close();
    }

    assert.deepEqual(errors, [], `Uncaught browser page errors: ${errors.join("; ")}`);
    console.log("✔ All C# practice mobile browser tests passed.");
  } finally {
    await browser.close();
    await server.stop();
  }
}

runTests().catch(error => {
  console.error(error);
  process.exit(1);
});
