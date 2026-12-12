class SqliteLabRunner {
  constructor(createWorker) {
    this.createWorker = createWorker;
  }

  run(request) {
    if (this.pending) throw new Error("SQLite is busy.");
    if (!this.worker) {
      this.worker = this.createWorker();
      this.worker.onmessage = event => {
        if (event.data.id !== this.pending?.id) return;
        if (event.data.fatal) return this.stop(event.data.error);
        const pending = this.pending;
        this.pending = null;
        clearTimeout(pending.timer);
        if (event.data.error) pending.reject(new Error(event.data.error));
        else pending.resolve(event.data.result);
      };
      this.worker.onerror = () => this.stop("Could not start SQLite. Check the connection and retry.");
    }
    const id = (this.id || 0) + 1;
    this.id = id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.stop("SQLite exceeded the time limit. Simplify the query or retry the first load."), 12000);
      this.pending = { id, resolve, reject, timer };
      this.worker.postMessage({ id, request });
    });
  }

  stop(message = "Execution stopped.") {
    clearTimeout(this.pending?.timer);
    this.pending?.reject(new Error(message));
    this.pending = null;
    this.worker?.terminate();
    this.worker = null;
  }
}

export function createPracticeRunners(
  onDotnetStatus,
  createSqliteWorker = () => new Worker(new URL("./practice-sqlite-worker.js", import.meta.url), { type: "module" })
) {
  const sqlite = new SqliteLabRunner(createSqliteWorker);
  let dotnet;
  return {
    sql: request => sqlite.run(request),
    async csharp(source, input, signal) {
      signal?.throwIfAborted();
      const { DotnetRunner } = await import("./csharp-dotnet-client.js");
      signal?.throwIfAborted();
      dotnet ??= new DotnetRunner({ onStatus: onDotnetStatus, maxRuns: 24 });
      const onAbort = () => dotnet?.stop();
      signal?.addEventListener("abort", onAbort, { once: true });
      try {
        return await dotnet.run(source, input);
      } finally {
        signal?.removeEventListener("abort", onAbort);
      }
    },
    stop() {
      sqlite.stop();
      dotnet?.dispose();
      dotnet = null;
    }
  };
}
