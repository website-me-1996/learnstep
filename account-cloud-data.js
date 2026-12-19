// Shared allowlist. Never include credentials, provider keys or old link codes.
const profile = "(?:default|learner-[a-z0-9-]{1,60})";
const scoped = new RegExp("^(?:khotwa-learner:"+profile+":(?:state|growth|profile)|(?:learnstep-stars-v1|learnstep-weekly-v1|learnstep-adaptive-v1|learnstep-coach-profile-v1|learnstep-history-v1|learnstep-certificates-v1|steplearn-csharp-v1|learnstep-guided-build-v1|khotwa-angular-workspace-v1):"+profile+"|(?:learnstep-practice-v1|learnstep-db-visual-v1|khotwa-learning-agents-v1):"+profile+":[a-zA-Z0-9_.:-]{1,180})$");
const exact = new Set(["khotwa-learners-v1","khotwa-active-learner-v1","khotwa-v1","khotwa-growth-v1","khotwa-profile-card-v1","learnstep-preferences-v1","learnstep-native-tutor-v1","learnstep-local-tutor","learnstep-tutor-profile"]);
export const MAX_ACCOUNT_BYTES = 4 * 1024 * 1024;
export const isLearnerId = id => typeof id === "string" && new RegExp("^"+profile+"$").test(id);
export const isLearningKey = key => typeof key === "string" && (exact.has(key) || scoped.test(key));
const record = x => x && typeof x === "object" && !Array.isArray(x);
export function validSnapshot(value) {
  if (!record(value) || value.version !== 1 || !record(value.local) || !record(value.workspaces)) return false;
  if (Object.keys(value).some(k=>!["version","local","workspaces"].includes(k))) return false;
  const local=Object.entries(value.local), workspaces=Object.entries(value.workspaces);
  return local.length <= 2500 && workspaces.length <= 31 &&
    local.every(([key,v])=>isLearningKey(key) && typeof v === "string") &&
    workspaces.every(([id,v])=>isLearnerId(id) && record(v) && v.version===1 && v.learnerId===id &&
      record(v.progress) && record(v.workspaces));
}
export const emptySnapshot = () => ({version:1,local:{},workspaces:{}});
export function sortedSnapshot(value) {
  const sort = x=>Object.fromEntries(Object.entries(x).sort(([a],[b])=>a<b?-1:a>b?1:0));
  return {version:1,local:sort(value.local),workspaces:sort(value.workspaces)};
}
export function hasLearningData(value) {
  return Object.keys(value.local).some(k=>!["learnstep-preferences-v1","learnstep-native-tutor-v1","learnstep-local-tutor","learnstep-tutor-profile","khotwa-active-learner-v1"].includes(k)) ||
    Object.keys(value.workspaces).length>0;
}
