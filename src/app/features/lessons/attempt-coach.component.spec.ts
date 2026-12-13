import { expect, it } from "vitest";
import { adviceFor, attemptInput } from "./attempt-coach.component";

const failed = {
  profile:"learner-abc",track:"html",kind:"syntax",line:7,task:"Close the element",excerpt:"a".repeat(500)
};

it("keeps learner identifiers out of the bounded on-device hint request",()=>{
  const data=attemptInput(failed);
  expect(data.excerpt.length).toBe(300);
  expect(data.options).toHaveLength(3);
  expect(data.evidence.line).toBe(7);
  expect(JSON.stringify(data)).not.toContain(failed.profile);
});

it("uses the failed line, error category and track for the candidate hints",()=>{
  expect(adviceFor(failed)[2][1]).toContain("line 7");
  expect(adviceFor({...failed,kind:"name",track:"database"})[0][1]).toContain("name");
  expect(adviceFor({...failed,track:"database"})[1][1]).toContain("row");
  expect(adviceFor({...failed,kind:"concept"})[2][1]).toContain("choice");
  expect(adviceFor({...failed,kind:"constructor"})[0][1]).toContain("difference");
});
