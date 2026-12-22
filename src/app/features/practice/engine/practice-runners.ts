import type { DotnetRunner, DotnetRunResult } from "../../lessons/special/csharp-engine/csharp-dotnet-client";
import type { Execute } from "../../lessons/database/database-types";

interface PendingSql {
  id: number;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

class SqliteLabRunner {
  private readonly createWorker: () => Worker;
  private worker: Worker | null = null;
  private pending: PendingSql | null = null;
  private id = 0;

  constructor(createWorker: () => Worker) {
    this.createWorker = createWorker;
  }

  run(request: unknown): Promise<unknown> {
    if (this.pending) throw new Error("SQLite is busy.");
    if (!this.worker) {
      this.worker = this.createWorker();
      this.worker.onmessage = (event: MessageEvent) => {
        const data = event.data as { id?: number; fatal?: boolean; error?: string; result?: unknown };
        if (!this.pending || data.id !== this.pending.id) return;
        if (data.fatal) return this.stop(data.error);
        const pending = this.pending;
        this.pending = null;
        clearTimeout(pending.timer);
        if (data.error) pending.reject(new Error(data.error));
        else pending.resolve(data.result);
      };
      this.worker.onerror = () => this.stop("Could not start SQLite. Check the connection and retry.");
    }
    const id = this.id + 1;
    this.id = id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => this.stop("SQLite exceeded the time limit. Simplify the query or retry the first load."),
        12_000
      );
      this.pending = { id, resolve, reject, timer };
      this.worker!.postMessage({ id, request });
    });
  }

  stop(message = "Execution stopped."): void {
    clearTimeout(this.pending?.timer);
    this.pending?.reject(new Error(message));
    this.pending = null;
    this.worker?.terminate();
    this.worker = null;
  }
}

export interface PracticeRunners {
  sql: Execute;
  csharp(source: string, input: string, signal?: AbortSignal): Promise<DotnetRunResult>;
  stop(): void;
}

export function createPracticeRunners(
  onDotnetStatus?: (text: string) => void,
  createSqliteWorker: () => Worker = () =>
    new Worker(new URL("../practice-sqlite-worker.angular.js", import.meta.url), { type: "module" })
): PracticeRunners {
  const sqlite = new SqliteLabRunner(createSqliteWorker);
  let dotnet: DotnetRunner | null = null;
  return {
    sql: (request: unknown) => sqlite.run(request) as ReturnType<Execute>,
    async csharp(source: string, input: string, signal?: AbortSignal): Promise<DotnetRunResult> {
      signal?.throwIfAborted();
      const { DotnetRunner: RunnerClass } = await import(
        "../../lessons/special/csharp-engine/csharp-dotnet-client"
      );
      signal?.throwIfAborted();
      dotnet ??= new RunnerClass({ onStatus: onDotnetStatus, maxRuns: 24 });
      const onAbort = () => dotnet?.stop();
      signal?.addEventListener("abort", onAbort, { once: true });
      try {
        return await dotnet.run(source, input);
      } finally {
        signal?.removeEventListener("abort", onAbort);
      }
    },
    stop(): void {
      sqlite.stop();
      dotnet?.dispose();
      dotnet = null;
    }
  };
}
