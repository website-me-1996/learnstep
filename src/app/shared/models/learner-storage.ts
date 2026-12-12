export type LearnerRecordKind = "state" | "growth" | "profile" | "stars" | "weekly" | "csharp";

export interface LearnerProfile {
  id: string;
  name: string;
}

export interface LearnerStorageKeys {
  state: string;
  growth: string;
  profile: string;
  stars: string;
  weekly: string;
  csharp: string;
}

export type StorageReadError = "storage-unavailable" | "invalid-json" | "invalid-registry" | "unknown-profile";

export type StorageReadResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: StorageReadError };
