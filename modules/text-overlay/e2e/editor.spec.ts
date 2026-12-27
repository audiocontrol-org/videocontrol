import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const STORAGE_KEY = "text-overlay-editor";

/** Ten seconds long, although its only overlay ends at four. */
const PROJECT = `project:
  name: Test
  duration: 10
overlays:
  - id: sample
    type: code
    title: const answer = 42;
    in: "0:00"
    out: "0:04"
    transition: { in: cut, out: cut }
`;

/**
 * Opens the editor on a project. Every request that does not go to the local
 * server is blocked, and its URL is added to the returned list.
 */
async function openEditor(page: Page, yamlContent: string): Promise<string[]> {
  const outsideRequests: string[] = [];
  const isOutside = (url: URL) => url.hostname !== "localhost";
  await page.context().route(isOutside, async (route) => {
    outsideRequests.push(route.request().url());
    await route.abort();
  });
  await page.context().routeWebSocket(isOutside, async (socket) => {
    outsideRequests.push(socket.url());
    await socket.close();
  });

  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, JSON.stringify({ state: { yamlContent }, version: 0 })]
  );
  // The load event waits for Monaco, which one test holds back
  await page.goto("/editor.html", { waitUntil: "domcontentloaded" });
  return outsideRequests;
}

/** The numbers of the lines that have an error marker, from top to bottom. */
async function markedLines(page: Page): Promise<string[]> {
  return page.locator(".monaco-editor").first().evaluate((editor) => {
    const numbers = [...editor.querySelectorAll(".line-numbers")].map(
      (element) => ({
        text: element.textContent ?? "",
        box: element.getBoundingClientRect(),
      })
    );
    return [...editor.querySelectorAll(".squiggly-error")]
      .map((marker) => {
        const { top, bottom } = marker.getBoundingClientRect();
        const middle = (top + bottom) / 2;
        const line = numbers.find(
          ({ box }) => box.top <= middle && middle <= box.bottom
        );
        return line?.text ?? "no line";
      })
      .sort((a, b) => Number(a) - Number(b));
  });
}

test("loads without network access", async ({ page }) => {
  const outsideRequests = await openEditor(page, PROJECT);

  // Soft, so that a failure also lists the requests that caused it
  await expect
    .soft(page.locator(".monaco-editor .view-lines"))
    .toContainText("name: Test");
  // The highlighted code comes from files that load after the preview starts
  const code = page.locator("pre.shiki");
  await expect.soft(code).toHaveText("const answer = 42;");
  await expect.soft(code).toBeVisible();
  // Monaco starts its worker some time after the editor appears
  await expect.soft.poll(() => page.workers().length).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");

  expect(outsideRequests).toEqual([]);
});

const UNCLOSED_QUOTES = [
  {
    name: "the end of the file",
    lines: ["project:", "  framerate: 30", '  name: "Test', "  duration: 10"],
  },
  {
    name: "a later quote",
    lines: [
      "overlays:",
      "  - type: title",
      '    title: "Hello World',
      '    subtitle: "Welcome to Text Overlay"',
      '    in: "0:01"',
      '    out: "0:06"',
    ],
  },
];

for (const { name, lines } of UNCLOSED_QUOTES) {
  test(`marks a syntax error on its line when the string runs to ${name}`, async ({
    page,
  }) => {
    await openEditor(page, lines.join("\n"));

    await expect(page.getByText("Parse Error")).toBeVisible();
    await expect(page.getByText("Line 3:")).toBeVisible();
    await expect.poll(() => markedLines(page)).toEqual(["3"]);
  });
}

test("marks each validation error on its line", async ({ page }) => {
  await openEditor(
    page,
    PROJECT.replace("name: Test", "name: Test\n  misspelled: 1").replace(
      "type: code",
      "type: code\n    fontSize: big"
    )
  );

  await expect(page.getByText("Parse Error")).toBeVisible();
  await expect(page.getByText("Line 3:")).toBeVisible();
  await expect(page.getByText("Line 8:")).toBeVisible();
  await expect.poll(() => markedLines(page)).toEqual(["3", "8"]);
});

test("recovers from a saved framerate of 0", async ({ page }) => {
  await openEditor(page, PROJECT.replace("name: Test", "name: Test\n  framerate: 0"));

  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible();
  await expect(page.getByText("Line 3:")).toBeVisible();
  await expect.poll(() => markedLines(page)).toEqual(["3"]);
  await expect(page.locator("pre.shiki")).toHaveCount(0);

  // Double-clicking the number selects it, and typing replaces it
  await page.locator(".view-line").getByText("0", { exact: true }).dblclick();
  await page.keyboard.type("30");

  await expect(page.locator("pre.shiki")).toHaveText("const answer = 42;");
  await expect(page.getByText("Parse Error")).toBeHidden();
  await expect.poll(() => markedLines(page)).toEqual([]);
});

test("shows the project's explicit duration", async ({ page }) => {
  await openEditor(page, PROJECT);

  await expect(page.getByText("0:00 / 0:10", { exact: true })).toBeVisible();
});

test("shows a message while Monaco loads", async ({ page }) => {
  let finishLoading = () => {};
  const loading = new Promise<void>((resolve) => (finishLoading = resolve));
  await page.route(/setup-monaco/, async (route) => {
    await loading;
    await route.continue();
  });
  await openEditor(page, PROJECT);

  const message = page.getByText("Loading editor");
  await expect(message).toBeVisible();
  finishLoading();
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible();
  await expect(message).toBeHidden();
});

test("shows an error when Monaco cannot be loaded", async ({ page }) => {
  await page.route(/setup-monaco/, (route) => route.abort());
  await openEditor(page, PROJECT);

  await expect(page.getByRole("alert")).toContainText(
    "The editor could not be loaded"
  );
});
