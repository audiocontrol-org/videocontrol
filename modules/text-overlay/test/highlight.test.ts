import { expect, it } from "vitest";
import { highlight } from "@/utils/highlight";

it.each(["ts", "text", "plaintext", "txt", "plain", "ansi"])(
  "accepts %s as a language",
  async (lang) => {
    await expect(highlight("a", lang, "github-dark")).resolves.toContain(
      "<pre"
    );
  }
);

it("accepts none as a theme", async () => {
  await expect(highlight("a", "typescript", "none")).resolves.toContain("<pre");
});
