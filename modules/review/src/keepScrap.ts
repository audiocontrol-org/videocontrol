/** Marks what the director keeps to themselves. */
import { findScrap } from '@/scraps'
import { readScrapbook, writeScrapbook, type WrittenScrap } from '@/scrapbook'

/** False if it is not in the scrapbook. One at a time. */
export async function keepScrap(
  folder: string,
  id: string,
  isKept: boolean
): Promise<boolean> {
  const groups = await readScrapbook(folder)
  if (!findScrap(groups, id)) return false
  const mark = (scrap: WrittenScrap): WrittenScrap =>
    // Without a mark all see it, and nothing is written down then
    scrap.id === id ? { ...scrap, kept: isKept || undefined } : scrap
  await writeScrapbook(
    folder,
    groups.map((group) => ({ ...group, scraps: group.scraps.map(mark) }))
  )
  return true
}
