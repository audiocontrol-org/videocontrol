/** Takes words that did not come through the page, and screens them as well. */
import { readFile } from 'node:fs/promises'
import { addComment } from '@/commentsFile'
import { readSent } from '@/comments'
import { hashOf } from '@/hash'
import { describe } from '@/review'
import { verdictOn, type Screener } from '@/screening'
import { versionIn } from '@/talk'

/** Returns the number of the comment. The same words count once. */
export async function passOn(
  folder: string,
  { person, file }: { person: string; file: string },
  screener: Screener
): Promise<number> {
  const words = await readFile(file, 'utf8')
  const { review } = await describe(folder)
  const { edition: _, ...comment } = readSent({
    ...{ about: { type: 'video' }, kind: 'text', option: null, text: words },
    ...{ version: versionIn(review), edition: null },
    key: await hashOf(JSON.stringify([person, words])),
  })
  const verdict = await verdictOn(screener, comment.text)
  if (verdict !== 'pass') {
    throw new Error(
      `It was not passed on (${verdict}). The director can say in the chat what is meant`
    )
  }
  return addComment(folder, {
    ...{ ...comment, at: new Date().toISOString() },
    by: { id: `passed on: ${person}`, name: person, isDirector: false },
  })
}
