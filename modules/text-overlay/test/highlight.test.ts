import { describe, expect, it } from "vitest";
import { highlight } from "@/utils/highlight";

describe("highlight", () => {
  it.each([
    ["language", "not-a-language", "github-dark"],
    ["theme", "typescript", "not-a-theme"],
  ])("keeps working after an unknown %s", async (_kind, lang, theme) => {
    await expect(highlight("a", lang, theme)).rejects.toThrow(/not-a-/);

    const html = await highlight("const a = 1;", "typescript", "github-dark");
    expect(html).toContain("const");
  });

  it.each(["ts", "text", "plaintext"])("accepts %s as a language", async (lang) => {
    await expect(highlight("a", lang, "github-dark")).resolves.toContain("<pre");
  });
});
