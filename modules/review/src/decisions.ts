/** What the director decides by pressing a button on the page. */
import {
  readShape,
  SCENE_AREAS,
  type Entry,
  type Offer,
  type Pressed,
  type ProjectView,
} from '@videocontrol/project'
import { z } from 'zod'
import { decideLabel, lockLabel } from '@/labels'
import { areaOf, nameOf, titleOf } from '@/opened'
import { scenesOf } from '@/scenes'
import type { Decision, Lockable, Review, SentPress } from '@/view'

const pressShape = z.strictObject({
  press: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('lock'), locks: z.array(z.string()) }),
    z.strictObject({
      type: z.literal('decide'),
      proposal: z.int().positive(),
      option: z.string(),
    }),
  ]),
  version: z.string().nullable(),
  entry: z.int().nonnegative(),
  mark: z.string(),
}) satisfies z.ZodType<SentPress>

export const readPress = (value: unknown): SentPress =>
  readShape(pressShape, value, 'The decision')

/** An offer as the page shows it, with the scene that all of it belongs to. */
export function lockableOf({
  locks,
  opens,
  isAgain,
}: Offer): Omit<Lockable, 'mark'> {
  const [name, ...others] = new Set(locks.map(nameOf))
  const isScene = locks.every((id) =>
    SCENE_AREAS.some((area) => area === areaOf(id))
  )
  return {
    ...{ locks, isAgain, title: titleOf(locks), opens: titleOf(opens) },
    scene: isScene && others.length === 0 ? name : undefined,
  }
}

/** What became of a proposal, and the element that it is about. */
export interface Decided {
  element: string
  decision: Omit<Decision, 'mark'>
}

/** What became of a proposal. Undefined if there is none with this number. */
export function decisionOn(
  { state, entries, decidable }: ProjectView,
  proposal: number
): Decided | undefined {
  const proposed = state.proposals.get(proposal)
  if (!proposed) return undefined
  const decided = entries.find(
    (entry): entry is Entry<'decision'> =>
      entry.type === 'decision' && entry.proposal === proposal
  )
  const opens = decidable.get(proposal)
  return {
    element: proposed.entry.element,
    decision: {
      proposal,
      opens: opens && titleOf(opens),
      decided: decided && { what: decided.decided, at: decided.at },
    },
  }
}

/**
 * The entry for what was pressed. Undefined if the review does not offer it, or
 * is not the one that the person has seen.
 */
export function pressedOn(
  review: Review,
  { press, version, entry, mark }: SentPress
): Pressed | undefined {
  const shown = review.video?.version ?? null
  if (version !== shown || entry !== review.entry) return undefined
  if (press.type === 'lock') {
    const { locks } = press
    const offer = review.lockable.find(
      (one) =>
        one.mark === mark && JSON.stringify(one.locks) === JSON.stringify(locks)
    )
    return (
      offer && {
        ...{ type: 'lock', words: lockLabel(offer), locks },
        ...{ holds: [], version },
      }
    )
  }
  const { proposal, option } = press
  const item = review.rounds
    .flatMap(({ items }) => items)
    .find(
      ({ decision, options }) =>
        decision?.proposal === proposal &&
        decision.mark === mark &&
        decision.opens !== undefined &&
        options.some(({ name }) => name === option)
    )
  const element = item?.element
  if (!item || element === undefined) return undefined
  return {
    ...{ type: 'decision', words: decideLabel(option), element, proposal },
    decided: option,
    turnedDown: item.options
      .map(({ name }) => name)
      .filter((name) => name !== option),
  }
}

/** Whether the page shows what an offer locks, so that nobody locks unseen. */
export const isShown = (
  { scene, isAgain, locks }: Omit<Lockable, 'mark'>,
  review: Pick<Review, 'acts'>
): boolean =>
  isAgain ||
  scene === undefined ||
  locks.every((id) => areaOf(id) === 'story') ||
  scenesOf(review).some(({ name, shots }) => name === scene && shots.length > 0)
