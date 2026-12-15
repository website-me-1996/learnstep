import {describe,it,expect} from "vitest";
import {certificateName,eligible,parseCertificates} from "./certificates";
import type {TrackCompletion} from "../../core/services/track-completion.service";
const row:TrackCompletion={track:"html",total:2,completed:2,percent:100,next:null};
const cert={id:"LS-12345678-1234-1234-1234-123456789abc",track:"html",name:"أحمد",issuedAt:1000,lessons:2};
describe("completion certificates",()=>{
 it("requires actual complete positive totals, not percentage alone",()=>{
  expect(eligible(row)).toBe(true);
  expect(eligible({...row,completed:1})).toBe(false);
  expect(eligible({...row,total:null,completed:null})).toBe(false);
  expect(eligible({...row,total:0,completed:0})).toBe(false);
  expect(eligible(undefined)).toBe(false);
 });
 it("rejects corrupt and duplicate records without overwriting",()=>{
  expect(parseCertificates(null)).toEqual([]);
  expect(parseCertificates({version:1,items:[cert]})).toEqual([cert]);
  expect(parseCertificates({version:1,items:[cert,cert]})).toBeNull();
  expect(parseCertificates({version:1,items:[{...cert,lessons:0}]})).toBeNull();
  expect(parseCertificates({version:1,items:[{...cert,track:"invalid"}]})).toBeNull();
  expect(certificateName("  أحمد   عاشور ")).toBe("أحمد عاشور");
 });
});
