import { expect, it } from "vitest";
import { highlight } from "@/utils/highlight";

// Alone in its file, so that the unknown name is the first thing Shiki could
// see: a shared highlighter whose first call fails stays failed.
it("refuses an unknown theme and keeps working", async () => {
  await expect(highlight("a", "typescript", "not-a-theme")).rejects.toThrow(
    'Shiki has no theme "not-a-theme"'
  );

  const html = await highlight("const a = 1;", "typescript", "github-dark");
  expect(html).toContain("const");
});
