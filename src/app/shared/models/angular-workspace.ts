export interface AngularWorkspaceProgress extends Record<string, unknown> {
  lessonIndex?: number;
  completed?: readonly string[];
  mode?: "playground" | "project";
  stepAttempts?: Readonly<Record<string, unknown>>;
  stepByLesson?: Readonly<Record<string, string>>;
  predictions?: Readonly<Record<string, { guessedIndex: number; revealed: boolean }>>;
}

export type AngularWorkspaceFiles = Readonly<Record<string, string>>;

export interface AngularWorkspaceCollections extends Record<string, unknown> {
  project?: AngularWorkspaceFiles | null;
  playground?: Readonly<Record<string, AngularWorkspaceFiles>>;
  playgroundBaseline?: Readonly<Record<string, AngularWorkspaceFiles>>;
}

export interface AngularWorkspaceRecord extends Record<string, unknown> {
  learnerId?: string;
  version?: number;
  progress?: AngularWorkspaceProgress;
  workspaces?: AngularWorkspaceCollections;
}

export type WorkspaceReadResult =
  | { ok: true; value: unknown | null; source: "indexedDB" | "localStorage" | "none" }
  | { ok: false; error: "invalid-profile-id" | "storage-unavailable" | "indexeddb-error" | "invalid-json" };

export type WorkspaceWriteResult =
  | { ok: true; backend: "indexedDB" | "localStorage"; staleFallbackRetained: boolean }
  | { ok: false; error: "invalid-profile-id" | "storage-unavailable" };
