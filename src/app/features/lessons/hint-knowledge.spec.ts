import {expect,it} from "vitest";
import {retrievedHint} from "./hint-knowledge";
it("retrieves only facts supported by track and exact symbol",()=>{
 expect(retrievedHint("js",["راجع length","Check length"])?.visual[1]).toContain("last index");
 expect(retrievedHint("css",["راجع length","Check length"])).toBeNull();
 expect(retrievedHint("js",["راجع lengthValue","Check lengthValue"])).toBeNull();
 expect(retrievedHint("js",undefined)).toBeNull();
});
