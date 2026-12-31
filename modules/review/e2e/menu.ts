/** The menu of the bar, for the local tests. */
import type { Page } from 'playwright'

export const menuOf = (page: Page) =>
  page.getByRole('navigation', { name: 'Menu' })

export async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = menuOf(page)
  await menu.waitFor()
  return menu
}

/** Waits until a page says who is logged in. */
export async function isIn(page: Page, name = 'Sam'): Promise<void> {
  const menu = await openMenu(page)
  await menu
    .getByText(`You are logged in as ${name}`, { exact: true })
    .waitFor()
  await page.keyboard.press('Escape')
}
