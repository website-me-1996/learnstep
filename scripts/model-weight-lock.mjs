// Recorded from the successful Hub LFS + full-download SHA-256 verification
// in GitHub Actions run 49450909240, job 152223835934 (2026-12-15).
// A model revision change requires a separate, independently verified lock update.
import assert from "node:assert/strict";
import {tutorModels} from "../tutor-models.js";
import {publishedQwenBytes} from "../model-asset-paths.js";
const weights=Object.freeze({
 balanced:Object.freeze({revision:"22942cb7d7ba4cc81bb4673549ca4d4614469b5e",bytes:512096557,sha256:"41834041ab1b29eff9fc592f1a29a1844133aea35832ea9fa91682be13016100"}),
 light:Object.freeze({revision:"b8a5c0f183b78c55955a5364f610c36668b5e681",bytes:135658354,sha256:"0fab87142e3eb1fcacb881f8282e7473e62ad66920c347b81f088da6fda2da37"})
});
export function lockedWeight(profile,revision=tutorModels[profile]?.revision){
 assert.ok(Object.hasOwn(weights,profile),"Unknown model profile");
 const entry=weights[profile];
 assert.equal(entry.revision,revision,"Model revision changed: verify and update weight lock explicitly");
 assert.equal(entry.revision,tutorModels[profile].revision);
 assert.match(entry.sha256,/^[a-f0-9]{64}$/);
 assert.ok(Number.isSafeInteger(entry.bytes)&&entry.bytes>0);
 if(profile==="balanced")assert.equal(entry.bytes,publishedQwenBytes);
 return entry;
}
export function assertLockedManifest(manifest,info){
 const lock=lockedWeight(info.profile,info.revision);
 assert.equal(manifest.revision,lock.revision,"Manifest revision");
 assert.equal(manifest.bytes,lock.bytes,"Manifest byte length");
 assert.equal(manifest.sha256,lock.sha256,"Manifest whole-file SHA-256");
}
