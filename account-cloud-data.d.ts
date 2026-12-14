export interface AccountSnapshot { version:1; local:Record<string,string>; workspaces:Record<string,unknown>; }
export const MAX_ACCOUNT_BYTES:number;
export function isLearnerId(id:unknown):id is string;
export function isLearningKey(key:unknown):key is string;
export function validSnapshot(value:unknown):value is AccountSnapshot;
export function emptySnapshot():AccountSnapshot;
export function sortedSnapshot(value:AccountSnapshot):AccountSnapshot;
export function hasLearningData(value:AccountSnapshot):boolean;
