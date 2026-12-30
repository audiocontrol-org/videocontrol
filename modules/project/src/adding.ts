/** Adds an entry to the record while nobody else can. */
import { agreementsIn, finishChanges, open } from './disk'
import type { WrittenEntry } from './entries'
import { record, targetOf } from './record'
import { whileWriting } from './writing'

/** Returns the number of the entry, and the folder of the record it went to. */
export async function addTo(
  folder: string,
  entry: WrittenEntry,
  say: (text: string) => void,
  at: string
): Promise<{ id: number; place: string }> {
  const { folder: place } = targetOf(await open(folder), entry)
  return whileWriting(agreementsIn(place), say, async () => {
    // Read again, now that nobody else can write
    const opened = await open(folder)
    for (const name of await finishChanges(targetOf(opened, entry))) {
      say(
        `The last change of ${name} had not reached its file. The file says now what was recorded\n`
      )
    }
    return { id: await record(opened, entry, at), place }
  })
}
