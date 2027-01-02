/** Takes away what others saw in an earlier edition and do not see any more. */
import { atOnce } from '@/atOnce'
import { clearAll } from '@/clear'
import { editionEntry, editionKey, filesKey, type Edition } from '@/editions'
import { filesOf, findScrap, onlyThose, scrapsOf } from '@/scraps'
import { encode, type ReviewStore } from '@/store'
import type { Review } from '@/view'

/**
 * The edition before can still be watched to the end. That must not hold for
 * something that the director keeps to themselves now. Pieces that editions share
 * go once no edition names them.
 */
export async function dropHidden(
  store: ReviewStore,
  before: string,
  { scrapbook: seen }: Pick<Review, 'scrapbook'>
): Promise<void> {
  const found = await editionEntry(store, before)
  if (!found) return
  const { review, files, pieces } = found.value
  const gone = scrapsOf(review.scrapbook).filter(
    ({ id }) => findScrap(seen, id) === undefined
  )
  if (gone.length === 0) return
  const dropped = gone.flatMap(filesOf)
  const { addresses } = review
  const without = <Value>(all: Readonly<Record<string, Value>>) =>
    onlyThose(all, (id) => !dropped.includes(id))
  const rest: Edition = {
    review: {
      ...review,
      scrapbook: review.scrapbook.map((group) => ({
        ...group,
        scraps: group.scraps.filter((scrap) => !gone.includes(scrap)),
      })),
      ...(addresses && { addresses: without(addresses) }),
    },
    files: without(files),
    ...(pieces && { pieces: without(pieces) }),
  }
  // First it is not named any more, and then it is not there
  if (!(await store.set(editionKey(before), encode(rest), found.mark))) {
    throw new Error('It was published from elsewhere meanwhile. Publish again')
  }
  await atOnce(dropped, (id) => clearAll(store, filesKey(before, id)))
}
