import { Inject, Injectable, InjectionToken } from "@angular/core";
import {
  LearnerProfile,
  LearnerRecordKind,
  LearnerStorageKeys,
  StorageReadResult
} from "../../shared/models/learner-storage";

type ReadonlyStorage = Pick<Storage, "getItem">;

const REGISTRY_KEY = "khotwa-learners-v1";
const ACTIVE_PROFILE_KEY = "khotwa-active-learner-v1";
const DEFAULT_PROFILE: LearnerProfile = { id: "default", name: "المتعلم الحالي" };
const DEFAULT_KEYS: LearnerStorageKeys = {
  state: "khotwa-v1",
  growth: "khotwa-growth-v1",
  profile: "khotwa-profile-card-v1",
  stars: "learnstep-stars-v1:default",
  weekly: "learnstep-weekly-v1:default",
  csharp: "steplearn-csharp-v1:default"
};

export const LEARNER_STORAGE = new InjectionToken<ReadonlyStorage | null>("LEARNER_STORAGE", {
  providedIn: "root",
  factory: () => {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function profileKeys(profileId: string): LearnerStorageKeys {
  if (profileId === "default") return { ...DEFAULT_KEYS };
  const prefix = `khotwa-learner:${profileId}:`;
  return {
    state: `${prefix}state`,
    growth: `${prefix}growth`,
    profile: `${prefix}profile`,
    stars: `learnstep-stars-v1:${profileId}`,
    weekly: `learnstep-weekly-v1:${profileId}`,
    csharp: `steplearn-csharp-v1:${profileId}`
  };
}

@Injectable({ providedIn: "root" })
export class LearnerStorageService {
  constructor(@Inject(LEARNER_STORAGE) private readonly storage: ReadonlyStorage | null) {}

  profiles(): StorageReadResult<readonly LearnerProfile[]> {
    const stored = this.readJson(REGISTRY_KEY);
    if (!stored.ok) return stored;
    if (stored.value === null) return { ok: true, value: [{ ...DEFAULT_PROFILE }] };
    if (!isRecord(stored.value) || !Array.isArray(stored.value["profiles"])) {
      return { ok: false, error: "invalid-registry" };
    }

    const profiles: LearnerProfile[] = [{ ...DEFAULT_PROFILE }];
    const seenIds = new Set(["default"]);
    const seenNames = new Set([DEFAULT_PROFILE.name.toLocaleLowerCase()]);
    for (const candidate of stored.value["profiles"]) {
      if (!isRecord(candidate)) continue;
      const id = candidate["id"];
      const rawName = candidate["name"];
      if (typeof id !== "string" || !/^learner-[a-z0-9-]{1,60}$/.test(id) || typeof rawName !== "string") continue;
      const name = rawName.replace(/\s+/g, " ").trim().slice(0, 32);
      const foldedName = name.toLocaleLowerCase();
      if (!name || seenIds.has(id) || seenNames.has(foldedName) || profiles.length >= 30) continue;
      seenIds.add(id);
      seenNames.add(foldedName);
      profiles.push({ id, name });
    }
    return { ok: true, value: profiles };
  }

  activeProfile(): StorageReadResult<{ profile: LearnerProfile; keys: LearnerStorageKeys }> {
    const profiles = this.profiles();
    if (!profiles.ok) return profiles;
    if (!this.storage) return { ok: false, error: "storage-unavailable" };

    let activeId: string | null;
    try {
      activeId = this.storage.getItem(ACTIVE_PROFILE_KEY);
    } catch {
      return { ok: false, error: "storage-unavailable" };
    }
    const profile = profiles.value.find(candidate => candidate.id === activeId) ?? DEFAULT_PROFILE;
    return { ok: true, value: { profile: { ...profile }, keys: profileKeys(profile.id) } };
  }

  read(kind: LearnerRecordKind, profileId?: string): StorageReadResult<unknown | null> {
    let selectedId = profileId;
    if (selectedId === undefined) {
      const active = this.activeProfile();
      if (!active.ok) return active;
      selectedId = active.value.profile.id;
    } else {
      const profiles = this.profiles();
      if (!profiles.ok) return profiles;
      if (!profiles.value.some(profile => profile.id === selectedId)) {
        return { ok: false, error: "unknown-profile" };
      }
    }
    return this.readJson(profileKeys(selectedId)[kind]);
  }

  private readJson(key: string): StorageReadResult<unknown | null> {
    if (!this.storage) return { ok: false, error: "storage-unavailable" };
    let stored: string | null;
    try {
      stored = this.storage.getItem(key);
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
}
