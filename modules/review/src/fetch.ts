/**
 * Brings what was written and decided online into the project. No words leave
 * this file unless they have passed: neither printed nor in an error.
 */
import { errorMessage } from '@videocontrol/video-core'
import { openProject, recordPressed } from '@videocontrol/project'
import { atOnce } from '@/atOnce'
import { addComment } from '@/commentsFile'
import { offeredOn } from '@/decisions'
import { describe } from '@/review'
import { verdictOn, type Screener } from '@/screening'
import type { ReviewStore } from '@/store'
import type { About } from '@/view'
import {
  commentsIn,
  pressesIn,
  replace,
  type Kept,
  type KeptComment,
  type KeptPress,
} from '@/written'

/** What the agent hears about it. */
export interface Fetched {
  /** What those are about that wait for the director. */
  held: readonly About[]
  notScreened: { count: number; why: string } | undefined
  decided: readonly string[]
  notPossible: readonly { words: string; why: string }[]
  /** So many entries could not be read. */
  unreadable: number
}

interface Fetching {
  folder: string
  store: ReviewStore
  screener: Screener
  say(text: string): void
}

/** Returns why, if some could not be screened. */
async function screenAll({
  store,
  screener,
  say,
}: Fetching): Promise<string | undefined> {
  const waiting = (await commentsIn(store)).found.filter(
    ({ value }) => value.state === 'waiting'
  )
  if (waiting.length === 0) return undefined
  say(`Screening ${waiting.length} new`)
  let problem: string | undefined
  await atOnce(waiting, async (one) => {
    // If it does not work for one, it does not for the next one either
    if (problem !== undefined) return
    try {
      const verdict = await verdictOn(screener, one.value.text)
      const change: Partial<KeptComment> =
        verdict === 'pass'
          ? { state: 'passed' }
          : { state: 'held', reason: verdict }
      // If the director has decided meanwhile, that counts
      await replace(store, one, change)
    } catch (error) {
      problem = errorMessage(error)
    }
  })
  return problem
}

/** Gives those a number that everybody may read, and keeps them here. */
async function bring({ folder, store }: Fetching): Promise<void> {
  const { found } = await commentsIn(store)
  for (const one of found) {
    const { edition: _, state, reason: __, number, ...comment } = one.value
    if (state !== 'passed' || number !== null) continue
    const key = one.key.slice(one.key.indexOf('/') + 1)
    await replace(store, one, {
      number: await addComment(folder, { ...comment, key }),
    })
  }
}

/** Why what the director pressed cannot be recorded. Undefined once it is. */
async function recordOne(
  folder: string,
  { press, version, mark, words, opens, at }: KeptPress
): Promise<string | undefined> {
  const { entries } = await openProject(folder)
  // It broke off right after this the last time
  const isThere = entries.some(
    (one) => one.heard === 'review' && one.at === at && one.words === words
  )
  if (isThere) return undefined
  const { review } = await describe(folder)
  const shown = review.video?.version ?? null
  if (press.type === 'lock' && version !== shown) {
    return 'There is a newer version of the video than the one you saw'
  }
  const offered = offeredOn(review, { press, version, mark })
  if (!offered) {
    return 'What it was about has changed since then, or was decided already'
  }
  if (offered.opens !== opens) return 'It would open something else by now'
  try {
    await recordPressed(folder, offered.pressed, at)
    return undefined
  } catch (error) {
    return errorMessage(error)
  }
}

/** Can be run again at any time, also after it broke off. */
export async function fetchWritten(fetching: Fetching): Promise<Fetched> {
  const { folder, store } = fetching
  const why = await screenAll(fetching)
  await bring(fetching)
  const decided: string[] = []
  const notPossible: { words: string; why: string }[] = []
  const presses = await pressesIn(store)
  const waiting = presses.found.filter(({ value }) => value.state === 'waiting')
  for (const one of waiting as readonly Kept<KeptPress>[]) {
    const problem = await recordOne(folder, one.value)
    const { words } = one.value
    if (problem === undefined) decided.push(words)
    else notPossible.push({ words, why: problem })
    await replace(store, one, {
      state: problem === undefined ? 'recorded' : 'not possible',
      why: problem ?? null,
    })
  }
  const comments = await commentsIn(store)
  const count = (state: KeptComment['state']) =>
    comments.found.filter(({ value }) => value.state === state)
  const unscreened = count('waiting').length
  return {
    held: count('held').map(({ value }) => value.about),
    notScreened:
      unscreened === 0
        ? undefined
        : { count: unscreened, why: why ?? 'They came in just now' },
    ...{ decided, notPossible },
    unreadable: comments.unreadable + presses.unreadable,
  }
}
