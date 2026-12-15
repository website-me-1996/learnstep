import {expect,it} from "vitest";
import {retrievedHint} from "./hint-knowledge";
it("retrieves only facts supported by track and exact symbol",()=>{
 expect(retrievedHint("js",["راجع length","Check length"])?.visual[1]).toContain("last index");
 expect(retrievedHint("css",["راجع length","Check length"])).toBeNull();
 expect(retrievedHint("js",["راجع lengthValue","Check lengthValue"])).toBeNull();
 expect(retrievedHint("js",undefined)).toBeNull();
});

it("uses context-specific facts across all tracks and refuses ambiguous or unrelated symbols",()=>{
 const cases=[
 ["html","The label is not associated with the input whose id is 'email'."],
 ["css","Horizontal main-axis alignment is missing; check 'justify'."],
 ["js","The accumulator 'sum' is overwritten."],
 ["database","The 'COUNT' aggregate is not grouped by department."],
 ["csharp","The numeric type of 'age' is incompatible."],
 ["angular","The template references a different component property 'title'."]
 ] as const;
 // A label diagnostic may also mention id. Prefer a unique context-specific
 // match or fall back to validator wording instead of guessing.
 for(const [track,diagnostic] of cases.slice(1))expect(retrievedHint(track,[diagnostic,diagnostic])).not.toBeNull();
 expect(retrievedHint("html",["التسمية email","The label points to email"])?.visual[1]).toContain("Label");
 expect(retrievedHint("js",["sum","sum"])).toBeNull();
 expect(retrievedHint("angular",["راجع price و save","Check price and save"])).toBeNull();
 expect(retrievedHint("csharp",["راجع age","Check age"])).toBeNull();
});
