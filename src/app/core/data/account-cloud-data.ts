// Shared allowlist. Never include credentials, provider keys or old link codes.
export interface AccountSnapshot {
  version: 1;
  local: Record<string, string>;
  workspaces: Record<string, unknown>;
}

const profile = "(?:default|learner-[a-z0-9-]{1,60})";
const scoped = new RegExp(
  `^(?:khotwa-learner:${profile}:(?:state|growth|profile)|(?:learnstep-stars-v1|learnstep-weekly-v1|learnstep-adaptive-v1|learnstep-coach-profile-v1|learnstep-history-v1|learnstep-certificates-v1|steplearn-csharp-v1|learnstep-guided-build-v1|khotwa-angular-workspace-v1):${profile}|(?:learnstep-practice-v1|learnstep-db-visual-v1|khotwa-learning-agents-v1):${profile}:[a-zA-Z0-9_.:-]{1,180})$`
);
const exact = new Set<string>([
  "khotwa-learners-v1",
  "khotwa-active-learner-v1",
  "khotwa-v1",
  "khotwa-growth-v1",
  "khotwa-profile-card-v1",
  "learnstep-preferences-v1",
  "learnstep-native-tutor-v1",
  "learnstep-local-tutor",
  "learnstep-tutor-profile"
]);
const IGNORED_DATA_KEYS = new Set<string>([
  "learnstep-preferences-v1",
  "learnstep-native-tutor-v1",
  "learnstep-local-tutor",
  "learnstep-tutor-profile",
  "khotwa-active-learner-v1"
]);

export const MAX_ACCOUNT_BYTES = 4 * 1024 * 1024;

export const isLearnerId = (id: unknown): id is string =>
  typeof id === "string" && new RegExp(`^${profile}$`).test(id);

export const isLearningKey = (key: unknown): key is string =>
  typeof key === "string" && (exact.has(key) || scoped.test(key));

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validSnapshot(value: unknown): value is AccountSnapshot {
  if (!isRecord(value) || value["version"] !== 1 || !isRecord(value["local"]) || !isRecord(value["workspaces"])) {
    return false;
  }
  if (Object.keys(value).some(k => k !== "version" && k !== "local" && k !== "workspaces")) {
    return false;
  }
  const local = Object.entries(value["local"]);
  const workspaces = Object.entries(value["workspaces"]);
  return (
    local.length <= 2500 &&
    workspaces.length <= 31 &&
    local.every(([key, v]) => isLearningKey(key) && typeof v === "string") &&
    workspaces.every(
      ([id, v]) =>
        isLearnerId(id) &&
        isRecord(v) &&
        v["version"] === 1 &&
        v["learnerId"] === id &&
        isRecord(v["progress"]) &&
        isRecord(v["workspaces"])
    )
  );
}

export const emptySnapshot = (): AccountSnapshot => ({
  version: 1,
  local: {},
  workspaces: {}
});

export function sortedSnapshot(value: AccountSnapshot): AccountSnapshot {
  const sort = <T>(record: Record<string, T>): Record<string, T> =>
    Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return {
    version: 1,
    local: sort(value.local),
    workspaces: sort(value.workspaces)
  };
}

export function hasLearningData(value: AccountSnapshot): boolean {
  return (
    Object.keys(value.local).some(k => !IGNORED_DATA_KEYS.has(k)) ||
    Object.keys(value.workspaces).length > 0
  );
}
