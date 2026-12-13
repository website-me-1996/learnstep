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
