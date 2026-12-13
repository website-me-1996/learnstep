import type { ProgressSyncOptions, ProgressSyncPayload, ProgressSyncResult } from "./src/app/shared/models/progress-sync.js";

export interface ProgressSyncClient {
  sync(local: ProgressSyncPayload, options?: ProgressSyncOptions): Promise<ProgressSyncResult>;
}

export function makeLinkCode(): string;
export function readLinkCode(input: string): string | null;
export function createSyncClient(code: string, fetcher?: typeof fetch): Promise<ProgressSyncClient>;
