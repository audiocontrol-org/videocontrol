import type { Page } from "@playwright/test";
import { EDITOR_STORAGE_KEY } from "@/editor/lib/storage-key";

/**
 * Opens the editor on a project. Every request that does not go to the local
 * server is blocked, and its URL is added to the returned list.
 */
export async function openEditor(
  page: Page,
  yamlContent: string
): Promise<string[]> {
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
    [EDITOR_STORAGE_KEY, JSON.stringify({ state: { yamlContent }, version: 0 })]
  );
  // The load event waits for Monaco, which one test holds back
  await page.goto("/editor.html", { waitUntil: "domcontentloaded" });
  return outsideRequests;
}
