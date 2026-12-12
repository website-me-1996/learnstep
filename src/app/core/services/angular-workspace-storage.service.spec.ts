import { describe, expect, it } from "vitest";
import { AngularWorkspaceRecord } from "../../shared/models/angular-workspace";
import {
  AngularWorkspaceStorageService,
  WorkspaceDatabase
} from "./angular-workspace-storage.service";

const FALLBACK_PREFIX = "khotwa-angular-workspace-v1:";

function memoryStorage(entries: Record<string, string> = {}) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    values
  };
}

class MemoryWorkspaceDatabase implements WorkspaceDatabase {
  readonly values = new Map<string, unknown>();
  failReads = false;
  failWrites = false;

  async get(learnerId: string): Promise<unknown | null> {
    if (this.failReads) throw new Error("IndexedDB read failed.");
    return this.values.get(learnerId) ?? null;
  }

  async put(record: { learnerId?: string }): Promise<void> {
    if (this.failWrites) throw new Error("IndexedDB write failed.");
    if (record.learnerId) this.values.set(record.learnerId, record);
  }
}

describe("Angular workspace storage compatibility", () => {
  it("prefers IndexedDB, then reads the existing per-profile localStorage fallback", async () => {
    const database = new MemoryWorkspaceDatabase();
    const fallback = memoryStorage({
      [`${FALLBACK_PREFIX}default`]: JSON.stringify({ learnerId: "default", progress: { lessonIndex: 2 } })
    });
    const service = new AngularWorkspaceStorageService(database, fallback);

    expect(await service.read("default")).toEqual({
      ok: true,
      value: { learnerId: "default", progress: { lessonIndex: 2 } },
      source: "localStorage"
    });

    database.values.set("default", { learnerId: "default", progress: { lessonIndex: 4 } });
    expect(await service.read("default")).toEqual({
      ok: true,
      value: { learnerId: "default", progress: { lessonIndex: 4 } },
      source: "indexedDB"
    });
    expect(await service.read("learner-other")).toEqual({ ok: true, value: null, source: "none" });
  });

  it("writes the exact legacy fallback key and retains the complete workspace record", async () => {
    const database = new MemoryWorkspaceDatabase();
    database.failWrites = true;
    const fallback = memoryStorage();
    const service = new AngularWorkspaceStorageService(database, fallback);
    const original: AngularWorkspaceRecord = {
      version: 1,
      progress: {
        lessonIndex: 5,
        completed: ["ts-intro"],
        mode: "project",
        stepAttempts: { "ts-intro": { "setup": 2 } },
        stepByLesson: { "ts-intro": "setup" },
        predictions: { "ts-intro:setup": { guessedIndex: 2, revealed: true } }
      },
      workspaces: {
        project: { "src/app.ts": "const value = 1;" },
        playground: { "ts-intro": { "src/app.ts": "const baseline = true;" } },
        playgroundBaseline: { "ts-intro": { "src/app.ts": "const baseline = true;" } }
      },
      preservedExtension: { flag: true, entries: [1, "kept"] }
    };

    expect(await service.write("learner-one", original)).toEqual({
      ok: true,
      backend: "localStorage",
      staleFallbackRetained: false
    });
    expect(JSON.parse(fallback.values.get(`${FALLBACK_PREFIX}learner-one`) ?? "null")).toEqual({
      ...original,
      learnerId: "learner-one"
    });
    expect(fallback.values.has(`${FALLBACK_PREFIX}default`)).toBe(false);
  });

  it("removes the old fallback only after IndexedDB write succeeds", async () => {
    const database = new MemoryWorkspaceDatabase();
    const fallback = memoryStorage({
      [`${FALLBACK_PREFIX}default`]: JSON.stringify({ learnerId: "default", progress: { lessonIndex: 1 } })
    });
    const service = new AngularWorkspaceStorageService(database, fallback);

    expect(await service.write("default", { version: 1 })).toEqual({
      ok: true,
      backend: "indexedDB",
      staleFallbackRetained: false
    });
    expect(database.values.get("default")).toEqual({ version: 1, learnerId: "default" });
    expect(fallback.values.has(`${FALLBACK_PREFIX}default`)).toBe(false);
  });

  it("keeps a stale fallback if cleanup fails after a successful IndexedDB save", async () => {
    const database = new MemoryWorkspaceDatabase();
    const fallback = {
      ...memoryStorage(),
      removeItem: () => {
        throw new Error("localStorage unavailable");
      }
    };
    const service = new AngularWorkspaceStorageService(database, fallback);

    expect(await service.write("default", { progress: { lessonIndex: 1 } })).toEqual({
      ok: true,
      backend: "indexedDB",
      staleFallbackRetained: true
    });
  });

  it("surfaces malformed, failed, and quota-limited storage without manufacturing records", async () => {
    const invalidFallback = memoryStorage({ [`${FALLBACK_PREFIX}default`]: "{" });
    const invalid = new AngularWorkspaceStorageService(null, invalidFallback);
    expect(await invalid.read("default")).toEqual({ ok: false, error: "invalid-json" });

    const failingDatabase = new MemoryWorkspaceDatabase();
    failingDatabase.failReads = true;
    const failed = new AngularWorkspaceStorageService(failingDatabase, memoryStorage());
    expect(await failed.read("default")).toEqual({ ok: false, error: "indexeddb-error" });

    const unavailable = new AngularWorkspaceStorageService(null, null);
    expect(await unavailable.read("default")).toEqual({ ok: false, error: "storage-unavailable" });
    expect(await unavailable.write("default", { version: 1 })).toEqual({ ok: false, error: "storage-unavailable" });
    expect(await unavailable.read("")).toEqual({ ok: false, error: "invalid-profile-id" });

    const quotaDatabase = new MemoryWorkspaceDatabase();
    quotaDatabase.failWrites = true;
    const quotaLimited = new AngularWorkspaceStorageService(quotaDatabase, {
      getItem: () => null,
      setItem: () => {
        const error = new Error("Storage quota exceeded.");
        error.name = "QuotaExceededError";
        throw error;
      },
      removeItem: () => undefined
    });
    expect(await quotaLimited.write("default", { version: 1 })).toEqual({
      ok: false,
      error: "storage-unavailable"
    });
  });
});
