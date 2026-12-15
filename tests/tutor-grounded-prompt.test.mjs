import test from "node:test";import assert from "node:assert/strict";
import {groundedMessages} from "../tutor-grounded-prompt.js";
test("Arabic few-shot prompt includes examples and only bounded validator facts",()=>{
 const messages=groundedMessages({language:"ar",verifiedDiagnostic:"الحقل price مفقود",options:["راجع الحقل"],excerpt:"PRIVATE CODE",profile:"PRIVATE ID"},0);
 assert.ok(messages.some(m=>m.role==="assistant"));
 assert.match(messages.at(-1).content,/price/);
 assert.doesNotMatch(JSON.stringify(messages),/PRIVATE/);
});
