import { describe,expect,it } from "vitest";
import { previewDocument } from "./web-preview";

describe("Web preview documents",()=>{
  it("puts restrictions before HTML content and leaves scripts disabled",()=>{
    const result=previewDocument("html","<h1>Hello</h1>",true);
    expect(result.indexOf("default-src 'none'")).toBeLessThan(result.indexOf("<h1>"));
    expect(result).not.toContain("script-src 'unsafe-inline'");
  });
  it("keeps embedded closing tags inside JS source",()=>{
    const result=previewDocument("js",'console.log("</script>")',true);
    expect(result.match(/<\/script>/g)).toHaveLength(1);
    expect(result).toContain("\\u003c/script>");
  });
  it("keeps CSS within its style tag",()=>{
    expect(previewDocument("css","</STYLE><p>",false)).not.toContain("</STYLE>");
  });
});
