/** Marks what the director shows to guests. */
import { findScrap } from '@/scraps'
import { readScrapbook, writeScrapbook, type WrittenScrap } from '@/scrapbook'

/** False if it is not in the scrapbook. One at a time. */
export async function showScrap(
  folder: string,
  id: string,
  isShown: boolean
): Promise<boolean> {
  const groups = await readScrapbook(folder)
  if (!findScrap(groups, id)) return false
  const mark = (scrap: WrittenScrap): WrittenScrap =>
    // Without a mark it is hidden, and is not written down then
    scrap.id === id ? { ...scrap, shown: isShown || undefined } : scrap
  await writeScrapbook(
    folder,
    groups.map((group) => ({ ...group, scraps: group.scraps.map(mark) }))
  )
  return true
}
