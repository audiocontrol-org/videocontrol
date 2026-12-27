import * as os from "node:os";
import * as path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { propsFilePath } from "@/cli/commands/render";

afterEach(() => {
  vi.useRealTimers();
});

it("names two renders started in the same millisecond differently", () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);

  const first = propsFilePath();
  const second = propsFilePath();

  expect(first).not.toBe(second);
  expect(path.dirname(first)).toBe(path.normalize(os.tmpdir()));
});
