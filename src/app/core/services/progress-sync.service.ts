import { Inject, Injectable, InjectionToken } from "@angular/core";
import { createSyncClient, makeLinkCode, readLinkCode } from "../../../../progress-sync-client.js";
import {
  ProgressSyncSession
} from "../../shared/models/progress-sync";

export const PROGRESS_SYNC_FETCHER = new InjectionToken<typeof fetch>("PROGRESS_SYNC_FETCHER", {
  providedIn: "root",
  factory: () => globalThis.fetch.bind(globalThis)
});

@Injectable({ providedIn: "root" })
export class ProgressSyncService {
  constructor(@Inject(PROGRESS_SYNC_FETCHER) private readonly fetcher: typeof fetch) {}

  createLinkCode(): string {
    return makeLinkCode();
  }

  createSession(code: string): Promise<ProgressSyncSession> {
    const validCode = readLinkCode(code);
    if (!validCode) return Promise.reject(new Error("code"));
    return createSyncClient(validCode, this.fetcher);
  }
}
