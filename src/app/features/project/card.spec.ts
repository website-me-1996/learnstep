import { expect, it } from "vitest";
import { complete, exportCard, openCard } from "./card";

it("retains legacy card data and requires meaningful fields for completion", () => {
  const image = "data:image/png;base64,AAAA";
  const card = openCard(JSON.stringify({ name: "Ada", role: "Developer", about: " ", image, revision: 7 }));
  expect(card).toMatchObject({ image, revision: 7 });
  expect(complete(card)).toBe(false);
  expect(complete({ ...card, about: "I build websites" })).toBe(true);
});

it("refuses to overwrite malformed or unsupported records", () => {
  for (const value of ["{", "[]", "null", '{"name":5}', '{"image":"https://example.com/photo"}']) {
    expect(() => openCard(value)).toThrow();
  }
});

it("exports escaped text without remote images or private record metadata", () => {
  const html = exportCard({
    ...openCard(null), name: "</title><script>bad()</script>", about: "A & B",
    image: "https://example.com/photo", extra: "private-value"
  }, false);
  expect(html).toContain('dir="rtl"');
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("A &amp; B");
  expect(html).not.toMatch(/<script>|<img|private-value/);
});

it("rejects unsupported and oversized photos before decoding", async () => {
  const { cardPhoto } = await import("./card");
  await expect(cardPhoto(new File(["text"], "text.svg", { type: "image/svg+xml" }))).rejects.toThrow("Unsupported photo");
  await expect(cardPhoto({ type: "image/png", size: 8388609 } as File)).rejects.toThrow("Unsupported photo");
});

it("exports only public content by default and escapes gallery metadata and opt-in notes", () => {
  const data = {
    pageSection: { title: "My page", description: "<script>bad()</script>" },
    note: "Private <note>", todos: ["Private task"],
    gallery: [{src: "data:image/jpeg;base64,AAAA", alt: '" onload="bad()', caption: "<img>"},
      {src: "https://example.com/remote"}]
  };
  const html = exportCard(openCard(null), true, {data, personal: false});
  expect(html).toContain("My page");
  expect(html).toContain("&quot; onload=&quot;");
  expect(html).not.toMatch(/Private|<script>|https:| onload="/);
  const personal = exportCard(openCard(null), true, {data, personal: true});
  expect(personal).toContain("Private &lt;note&gt;");
  expect(personal).toContain("Private task");
});

it("stores snippets as numbered text without private part notes or user paths", async () => {
  const { projectArchive } = await import("./card");
  const archive = await projectArchive("<main>page</main>", [
    {id:"../bad", label:"../bad.html", course:"js", objective:"", note:"Secret",code:"<script>demo()</script>"}
  ]);
  expect(Object.keys(archive.files).sort()).toEqual(["index.html", "snippets/", "snippets/001.txt"]);
  expect(await archive.file("snippets/001.txt")!.async("string")).toBe("../bad.html\n\n<script>demo()</script>");
});

it("enables only unlocked demos and scopes the script to a fresh nonce", () => {
  const render = () => exportCard(openCard(null), true, {data:{},personal:false,tools:["calculator"]});
  const html = render();
  const nonce = html.match(/<script nonce="([^"]+)"/)?.[1];
  expect(nonce).toBeTruthy();
  expect(html).toContain("script-src 'nonce-" + nonce + "'");
  expect(html).toContain("form-action 'none'");
  expect(render()).not.toContain(nonce!);
  expect(html).toContain('<form id="calculator"');
  expect(html).not.toContain('<form id="signup"');
  expect(exportCard(openCard(null), false)).not.toContain("<script");
});

it("starts private tools blank unless opted in, with no markup from saved text", () => {
  const data = {note:"</textarea><script>secret()</script>",todos:["Secret task"]};
  const render = (personal: boolean) => exportCard(openCard(null), false, {data,personal,tools:["note","todos"]});
  expect(render(false)).not.toMatch(/secret\(\)|Secret task/);
  expect(render(true)).toContain("&lt;/textarea&gt;&lt;script&gt;secret()");
  expect(render(true)).not.toContain("</textarea><script>");
});
