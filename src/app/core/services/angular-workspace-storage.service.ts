import { Inject, Injectable, InjectionToken } from "@angular/core";
import {
  AngularWorkspaceRecord,
  WorkspaceReadResult,
  WorkspaceWriteResult
} from "../../shared/models/angular-workspace";

export interface WorkspaceDatabase {
  get(learnerId: string): Promise<unknown | null>;
  put(record: AngularWorkspaceRecord): Promise<void>;
}

type WorkspaceLocalStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const DATABASE_NAME = "khotwa-angular-workspaces-v1";
const DATABASE_VERSION = 1;
const STORE_NAME = "profiles";
const FALLBACK_PREFIX = "khotwa-angular-workspace-v1:";

function browserDatabase(): WorkspaceDatabase | null {
  try {
    const factory = globalThis.indexedDB;
    return factory ? new IndexedDbWorkspaceDatabase(factory) : null;
  } catch {
    return null;
  }
}

function browserStorage(): WorkspaceLocalStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const ANGULAR_WORKSPACE_DATABASE = new InjectionToken<WorkspaceDatabase | null>(
  "ANGULAR_WORKSPACE_DATABASE",
  { providedIn: "root", factory: browserDatabase }
);

export const ANGULAR_WORKSPACE_FALLBACK = new InjectionToken<WorkspaceLocalStorage | null>(
  "ANGULAR_WORKSPACE_FALLBACK",
  { providedIn: "root", factory: browserStorage }
);

export class IndexedDbWorkspaceDatabase implements WorkspaceDatabase {
  private databasePromise: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory) {}

  async get(learnerId: string): Promise<unknown | null> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      try {
        const request = database.transaction(STORE_NAME, "readonly")
          .objectStore(STORE_NAME)
          .get(learnerId);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed."));
      } catch (error) {
        reject(error);
      }
    });
  }

  async put(record: AngularWorkspaceRecord): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      try {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put(record);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB write failed."));
        transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB write was aborted."));
      } catch (error) {
        reject(error);
      }
    });
  }

  private open(): Promise<IDBDatabase> {
    if (this.databasePromise) return this.databasePromise;
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      let blocked = false;
      try {
        request = this.factory.open(DATABASE_NAME, DATABASE_VERSION);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: "learnerId" });
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) {
          database.close();
          return;
        }
        database.onversionchange = () => {
          database.close();
          this.databasePromise = null;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed."));
      request.onblocked = () => {
        blocked = true;
        reject(new Error("IndexedDB open was blocked."));
      };
    }).catch(error => {
      this.databasePromise = null;
      throw error;
    });
    this.databasePromise = opening;
    return opening;
  }
}

function isRecord(value: unknown): value is AngularWorkspaceRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

@Injectable({ providedIn: "root" })
export class AngularWorkspaceStorageService {
  constructor(
    @Inject(ANGULAR_WORKSPACE_DATABASE) private readonly database: WorkspaceDatabase | null,
    @Inject(ANGULAR_WORKSPACE_FALLBACK) private readonly fallback: WorkspaceLocalStorage | null
  ) {}

  async read(learnerId: string): Promise<WorkspaceReadResult> {
    if (!this.isValidLearnerId(learnerId)) return { ok: false, error: "invalid-profile-id" };

    let indexedDbFailed = false;
    if (this.database) {
      try {
        const value = await this.database.get(learnerId);
        if (value !== null) return { ok: true, value, source: "indexedDB" };
      } catch {
        indexedDbFailed = true;
      }
    }

    const fallback = this.readFallback(learnerId);
    if (!fallback.ok) return fallback;
    if (fallback.value !== null) return { ok: true, value: fallback.value, source: "localStorage" };
    if (indexedDbFailed) return { ok: false, error: "indexeddb-error" };
    if (!this.database && !this.fallback) return { ok: false, error: "storage-unavailable" };
    return { ok: true, value: null, source: "none" };
  }

  async write(learnerId: string, value: AngularWorkspaceRecord): Promise<WorkspaceWriteResult> {
    if (!this.isValidLearnerId(learnerId)) return { ok: false, error: "invalid-profile-id" };
    if (!isRecord(value)) return { ok: false, error: "storage-unavailable" };
    const record = { ...value, learnerId };

    if (this.database) {
      try {
        await this.database.put(record);
        let staleFallbackRetained = false;
        try {
          this.fallback?.removeItem(FALLBACK_PREFIX + learnerId);
        } catch {
          staleFallbackRetained = true;
        }
        return { ok: true, backend: "indexedDB", staleFallbackRetained };
      } catch {
        // Keep the existing localStorage fallback available when IndexedDB fails.
      }
    }

    if (!this.fallback) return { ok: false, error: "storage-unavailable" };
    try {
      this.fallback.setItem(FALLBACK_PREFIX + learnerId, JSON.stringify(record));
      return { ok: true, backend: "localStorage", staleFallbackRetained: false };
    } catch {
      return { ok: false, error: "storage-unavailable" };
    }
  }

  private readFallback(learnerId: string): { ok: true; value: unknown | null } | { ok: false; error: "storage-unavailable" | "invalid-json" } {
    if (!this.fallback) return { ok: true, value: null };
    let stored: string | null;
    try {
      stored = this.fallback.getItem(FALLBACK_PREFIX + learnerId);
    } catch {
      return { ok: false, error: "storage-unavailable" };
    }
    if (stored === null) return { ok: true, value: null };
    try {
      return { ok: true, value: JSON.parse(stored) as unknown };
    } catch {
      return { ok: false, error: "invalid-json" };
    }
  }

  private isValidLearnerId(value: string): boolean {
    return value.length > 0 && value.length <= 80;
  }
}
