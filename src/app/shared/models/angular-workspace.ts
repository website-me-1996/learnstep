export interface AngularWorkspaceRecord extends Record<string, unknown> {
  learnerId?: string;
}

export type WorkspaceReadResult =
  | { ok: true; value: unknown | null; source: "indexedDB" | "localStorage" | "none" }
  | { ok: false; error: "invalid-profile-id" | "storage-unavailable" | "indexeddb-error" | "invalid-json" };

export type WorkspaceWriteResult =
  | { ok: true; backend: "indexedDB" | "localStorage"; staleFallbackRetained: boolean }
  | { ok: false; error: "invalid-profile-id" | "storage-unavailable" };
