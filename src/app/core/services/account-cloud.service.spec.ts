import {it,expect} from "vitest";
import {decideCloud} from "./account-cloud.service";
it("restores a fresh device but never replaces divergent learning records",()=>{
 expect(decideCloud("empty","remote",null,false)).toBe("restore");
 expect(decideCloud("local","remote",null,true)).toBe("conflict");
 expect(decideCloud("local",null,null,true)).toBe("consent");
 expect(decideCloud("local",null,null,true,true)).toBe("upload");
 expect(decideCloud("changed","base","base",true)).toBe("upload");
 expect(decideCloud("base","remote","base",true)).toBe("restore");
 expect(decideCloud("changed","remote","base",true)).toBe("conflict");
 expect(decideCloud("same","same",null,true)).toBe("same");
});
