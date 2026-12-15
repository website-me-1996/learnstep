import test from "node:test";
import assert from "node:assert/strict";
import {tutorModels,localTutorProfiles,recommendTutor,advancedTutorAvailable,advancedTutorResourceIssue,tutorRoleAllows} from "../tutor-models.js";
test("advanced is an opt-in profile, not a published package or default recommendation",()=>{
 assert.deepEqual(Object.keys(tutorModels),["light","balanced"]);
 assert.equal(localTutorProfiles.advanced.dtype,"q4");
 assert.match(localTutorProfiles.advanced.revision,/^[a-f0-9]{40}$/);
 assert.equal(recommendTutor({deviceMemory:16,hardwareConcurrency:12},10e9),"balanced");
 assert.equal(advancedTutorAvailable("https://learn-step.dev"),false);
 assert.equal(advancedTutorAvailable("https://learnstep-staging.ahmed-esssam-ashour.workers.dev"),true);
 assert.equal(advancedTutorAvailable("http://localhost:4200"),true);
 assert.equal(advancedTutorAvailable("https://other.example"),false);
});
test("resource hints block unsuitable downloads but do not treat absent estimates as facts",()=>{
 assert.equal(advancedTutorResourceIssue({connection:{saveData:true}},10e9),"save_data");
 assert.equal(advancedTutorResourceIssue({deviceMemory:4},10e9),"memory");
 assert.equal(advancedTutorResourceIssue({hardwareConcurrency:2},10e9),"cpu");
 assert.equal(advancedTutorResourceIssue({},2e9),"storage");
 assert.equal(advancedTutorResourceIssue({},undefined),null);
});
test("advanced runtime is limited to deeper coaching; light and balanced retain existing roles",()=>{
 for(const purpose of ["error","detail","explain","weekly"])assert.equal(tutorRoleAllows("advanced",{purpose}),true);
 assert.equal(tutorRoleAllows("advanced",{purpose:"hint",stage:1}),false);
 assert.equal(tutorRoleAllows("advanced",{purpose:"hint",stage:2}),true);
 assert.equal(tutorRoleAllows("advanced",{purpose:"benefit"}),false);
 assert.equal(tutorRoleAllows("light",{purpose:"hint",stage:1}),true);
 assert.equal(tutorRoleAllows("balanced",{purpose:"benefit"}),true);
});
