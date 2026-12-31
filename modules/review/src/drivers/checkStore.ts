/** What every store must do, or people could undo each other's changes. */
import { findingsOf, must, type Finding } from '@/drivers/finding'
import { randomKey, type ReviewStore } from '@/store'

const ONE = Uint8Array.of(1)
const TWO = Uint8Array.of(2)

/** Uses entries of its own, and removes them again. */
export async function checkStore(
  store: ReviewStore
): Promise<readonly Finding[]> {
  const prefix = `checks/${randomKey()}/`
  const key = `${prefix}entry`
  const inIt = async () => (await store.get(key))?.value[0]
  try {
    return [
      ...(await findingsOf('Only one of ten is the first', async () => {
        const all = await Promise.all(
          Array.from({ length: 10 }, () => store.set(key, ONE, null))
        )
        must(all.filter(Boolean).length === 1, 'Several were the first')
      })),
      ...(await findingsOf('A change needs the newest mark', async () => {
        const first = await store.get(key)
        must(first?.value[0] === 1, 'What was written is not there')
        const mark = first?.mark ?? ''
        must(await store.set(key, TWO, mark), 'A change was refused')
        must((await inIt()) === 2, 'An old entry was shown')
        must(!(await store.set(key, ONE, mark)), 'An old mark was enough')
        must((await inIt()) === 2, 'A newer entry was replaced')
      })),
      ...(await findingsOf('Only one of ten changes counts', async () => {
        const mark = (await store.get(key))?.mark ?? ''
        const all = await Promise.all(
          Array.from({ length: 10 }, (_, index) =>
            store.set(key, Uint8Array.of(10 + index), mark)
          )
        )
        must(all.filter(Boolean).length === 1, 'Several counted')
        must((await inIt()) === 10 + all.indexOf(true), 'Another one is there')
      })),
      ...(await findingsOf('What is deleted is gone', async () => {
        const mark = (await store.get(key))?.mark ?? ''
        must((await store.list(prefix)).join() === key, 'The list is wrong')
        await store.delete(key)
        must((await store.get(key)) === undefined, 'It is still there')
        must((await store.list(prefix)).length === 0, 'It is still listed')
        must(!(await store.set(key, ONE, mark)), 'It came back')
      })),
    ]
  } finally {
    await store.delete(key)
  }
}
