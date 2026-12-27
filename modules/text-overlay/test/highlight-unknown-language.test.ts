import { expect, it } from "vitest";
import { highlight } from "@/utils/highlight";

// Alone in its file, so that the unknown name is the first thing Shiki could
// see: a shared highlighter whose first call fails stays failed.
it("refuses an unknown language and keeps working", async () => {
  await expect(
    highlight("a", "not-a-language", "github-dark")
  ).rejects.toThrow('Shiki has no language "not-a-language"');

  const html = await highlight("const a = 1;", "typescript", "github-dark");
  expect(html).toContain("const");
});
