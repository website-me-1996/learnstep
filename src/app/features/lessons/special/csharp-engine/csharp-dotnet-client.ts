import { loadDotnetAssets, type DotnetAssets, type LoadDotnetAssetsOptions } from "./csharp-dotnet-assets";

export interface DotnetDiagnostic {
  id: string;
  line: number;
  message: string;
}

export interface DotnetRunResult {
  ok: boolean;
  output?: string;
  message?: string;
  diagnostics?: DotnetDiagnostic[];
}

export interface DotnetRunnerOptions {
  document?: Document;
  window?: Window;
  onStatus?: (message: string) => void;
  bootTimeout?: number;
  runTimeout?: number;
  coldRunTimeout?: number;
  maxRuns?: number;
  loadAssets?: (options: LoadDotnetAssetsOptions) => Promise<DotnetAssets>;
}

interface PendingRun {
  id: number;
  resolve: (result: DotnetRunResult) => void;
  reject: (error: Error) => void;
}

// A disposable opaque-origin iframe owns the actual .NET Web Worker.
// Killing the iframe also kills synchronous infinite loops inside the runtime.
export class DotnetRunner {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly onStatus: (message: string) => void;
  private readonly bootTimeout: number;
  private readonly runTimeout: number;
  private readonly coldRunTimeout: number;
  private readonly maxRuns: number;
  private readonly loadAssets: (options: LoadDotnetAssetsOptions) => Promise<DotnetAssets>;
  private readonly listener: (event: MessageEvent) => void;

  private frame: HTMLIFrameElement | null = null;
  private ready: Promise<void> | null = null;
  private boot: { resolve: () => void; reject: (error: Error) => void } | null = null;
  private pending: PendingRun | null = null;
  private assets: DotnetAssets | null = null;
  private download: AbortController | null = null;
  private bootTimer?: ReturnType<typeof setTimeout>;
  private runTimer?: ReturnType<typeof setTimeout>;
  private nonce = "";
  private initialized = false;
  private id = 0;
  private runs = 0;
  private operation = 0;
  private busy = false;

  constructor({
    document: doc = globalThis.document,
    window: win = globalThis.window,
    onStatus = () => {},
    bootTimeout = 120_000,
    runTimeout = 20_000,
    coldRunTimeout = runTimeout === 20_000 ? 45_000 : runTimeout,
    maxRuns = 12,
    loadAssets = loadDotnetAssets
  }: DotnetRunnerOptions = {}) {
    this.doc = doc;
    this.win = win;
    this.onStatus = onStatus;
    this.bootTimeout = bootTimeout;
    this.runTimeout = runTimeout;
    this.coldRunTimeout = coldRunTimeout;
    this.maxRuns = maxRuns;
    this.loadAssets = loadAssets;
    this.listener = (e: MessageEvent) => this.receive(e);
    this.win.addEventListener("message", this.listener);
  }

  load(): Promise<void> {
    if (this.ready) return this.ready;
    this.nonce = crypto.randomUUID();
    this.ready = new Promise<void>((resolve, reject) => {
      this.boot = { resolve, reject };
      this.bootTimer = setTimeout(
        () => this.stop("استغرق تحميل .NET وقتًا طويلًا. جرّب التحميل مرة أخرى."),
        this.bootTimeout
      );
    });
    const nonce = this.nonce;
    this.download = new AbortController();
    Promise.resolve()
      .then(() =>
        this.loadAssets({
          signal: this.download!.signal,
          onStatus: message => {
            if (this.nonce === nonce && this.boot) this.onStatus(message);
          }
        })
      )
      .then(assets => {
        if (this.nonce !== nonce || !this.boot) return;
        this.assets = assets;
        this.frame = this.doc.createElement("iframe");
        this.frame.hidden = true;
        this.frame.title = "مشغّل C# المعزول";
        this.frame.setAttribute("sandbox", "allow-scripts");
        this.frame.setAttribute("referrerpolicy", "no-referrer");
        this.frame.src = `/csharp-dotnet/host.html#${nonce}`;
        this.doc.body.append(this.frame);
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        if (this.nonce === nonce && this.boot) this.stop(message);
      });
    return this.ready;
  }

  private receive(event: MessageEvent): void {
    const data = event.data as Record<string, unknown> | null | undefined;
    if (
      !this.frame ||
      event.source !== this.frame.contentWindow ||
      data?.["channel"] !== "steplearn-dotnet" ||
      data["nonce"] !== this.nonce
    ) {
      return;
    }
    const payload = data["payload"] as Record<string, unknown> | undefined;
    if (payload?.["type"] === "host-ready" && this.boot && !this.initialized) {
      this.initialized = true;
      this.frame.contentWindow?.postMessage(
        { channel: "steplearn-dotnet", nonce: this.nonce, payload: { type: "initialize", ...this.assets } },
        "*"
      );
      this.assets = null;
      return;
    }
    if (payload?.["type"] === "status") {
      this.onStatus(String(payload["message"] ?? ""));
      return;
    }
    if (payload?.["type"] === "ready") {
      clearTimeout(this.bootTimer);
      this.boot?.resolve();
      this.boot = null;
      this.onStatus(".NET جاهز.");
      return;
    }
    if (payload?.["type"] === "error") {
      this.stop(String(payload["message"] ?? ""));
      return;
    }
    if (payload?.["type"] === "result" && this.pending && this.pending.id === payload["id"]) {
      const pending = this.pending;
      this.pending = null;
      clearTimeout(this.runTimer);
      const result = payload["result"] as DotnetRunResult | undefined;
      if (!result || typeof result.ok !== "boolean") {
        pending.reject(new Error("وصل رد غير صالح من المشغّل."));
        this.stop();
        return;
      }
      this.runs++;
      pending.resolve(result);
      // Loaded student assemblies are isolated and reclaimed periodically.
      if (this.runs >= this.maxRuns) this.release();
    }
  }

  async run(source: string, input = ""): Promise<DotnetRunResult> {
    if (this.busy) throw new Error("يوجد برنامج يعمل الآن. أوقفه أولًا.");
    if (source.length > 32_000 || input.length > 32_000) {
      throw new Error("الكود أو المدخلات أطول من حدود التجربة.");
    }
    this.busy = true;
    const operation = ++this.operation;
    try {
      await this.load();
      if (operation !== this.operation || !this.frame) throw new Error("أُوقف التشغيل.");
      return await new Promise<DotnetRunResult>((resolve, reject) => {
        const id = ++this.id;
        this.pending = { id, resolve, reject };
        const limit = this.runs === 0 ? Math.max(this.runTimeout, this.coldRunTimeout) : this.runTimeout;
        this.runTimer = setTimeout(
          () =>
            this.stop(
              "أُوقف البرنامج بعد تجاوز مهلة التنفيذ. تأكد أن الكود لا يدخل في حلقة لانهائية، ثم أعد المحاولة."
            ),
          limit
        );
        this.frame!.contentWindow?.postMessage(
          { channel: "steplearn-dotnet", nonce: this.nonce, payload: { id, source, input } },
          "*"
        );
      });
    } finally {
      if (operation === this.operation) this.busy = false;
    }
  }

  release(): void {
    this.download?.abort();
    this.download = null;
    this.assets = null;
    this.initialized = false;
    clearTimeout(this.bootTimer);
    clearTimeout(this.runTimer);
    this.frame?.remove();
    this.frame = null;
    this.ready = null;
    this.boot = null;
    this.runs = 0;
  }

  stop(message = "أُوقف البرنامج. كودك محفوظ ويمكن تشغيله مرة أخرى."): void {
    const error = new Error(message);
    this.boot?.reject(error);
    this.pending?.reject(error);
    this.pending = null;
    this.operation++;
    this.busy = false;
    this.release();
  }

  dispose(): void {
    this.stop();
    this.win.removeEventListener("message", this.listener);
  }
}
