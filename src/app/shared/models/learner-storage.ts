export type LearnerRecordKind = "state" | "growth" | "profile";

export interface LearnerProfile {
  id: string;
  name: string;
}

export interface LearnerStorageKeys {
  state: string;
  growth: string;
  profile: string;
}

export type StorageReadResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: "storage-unavailable" | "invalid-json" | "invalid-registry" | "unknown-profile" };
