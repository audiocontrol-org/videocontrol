/** What is refused as long as the policy behind it holds. */
import type { Entry, NewEntry } from './entries'
import { isFirstDesign, questionKey, type State } from './order'
import {
  fingerprint,
  oneSpace,
  type GuardName,
  type Policy,
  type Question,
} from './policy'

export interface Refusal {
  policy: Policy
  /** Says what to do, in the words of those who make a video. */
  reason: string
}

/** Questions of the policies that hold and have no answer that still stands. */
export function unanswered(
  { answers }: State,
  policies: readonly Policy[]
): readonly { policy: Policy; question: Question }[] {
  return policies.flatMap((policy) =>
    policy.questions
      .filter(({ id, ask }) => {
        const answer = answers.get(questionKey(policy.name, id))
        return !answer || oneSpace(answer.asked) !== oneSpace(ask)
      })
      .map((question) => ({ policy, question }))
  )
}

type Guard = (
  state: State,
  policies: readonly Policy[],
  entry: NewEntry
) => string | undefined

/** The review website has the one that is missing: it is about rounds. */
const GUARDED: Partial<Record<GuardName, Guard>> = {
  'lock-after-first-part': (state, policies, entry) => {
    if (entry.type !== 'lock' || !isFirstDesign(state, entry)) return undefined
    if (entry.version === null) {
      return 'The first lock of the design language names the version in which one important part is finished. Render that part, keep it, and name it here.'
    }
    const missing = unanswered(state, policies)
    if (missing.length === 0) return undefined
    const questions = missing.map(({ question }) => question.ask).join(' ')
    return `Answer this before the lock: ${questions}`
  },
  'propose-elements': (_state, _policies, entry) =>
    entry.type === 'decision' && entry.proposal === null
      ? `Nothing was proposed for "${entry.element}" yet. Propose it first, so that people can see it before they decide.`
      : undefined,
  'change-fits-stage': ({ stage }, _policies, entry) =>
    entry.type === 'proposal' && stage !== 'making'
      ? 'The design language is not locked yet. Lock it first, or go on in discovery.'
      : undefined,
}

/** Whether this tool checks what the policy says, at least in part. */
export const isChecked = ({ guard }: Policy): boolean =>
  guard !== undefined && GUARDED[guard] !== undefined

/** The exceptions that still stand: not used, and what they are about is as it was. */
export const standing = (
  { exceptions }: State,
  policies: readonly Policy[]
): readonly Entry<'exception'>[] =>
  exceptions.flatMap(({ entry, used }) =>
    !used &&
    policies.some(
      (policy) =>
        policy.name === entry.agreement && fingerprint(policy) === entry.agreed
    )
      ? entry
      : []
  )

/** Whether an exception was made for such an entry. */
const lets = ({ lets: named }: Entry<'exception'>, entry: NewEntry): boolean =>
  named?.type === entry.type &&
  (named.element === undefined ||
    ('element' in entry && named.element === entry.element))

export interface Judgement {
  /** Each guard that refuses the entry, with its reason. */
  refusals: readonly Refusal[]
  /** The numbers of the exceptions that let it through elsewhere. */
  uses: number[]
}

export function judge(
  state: State,
  policies: readonly Policy[],
  entry: NewEntry
): Judgement {
  const usable = standing(state, policies).filter((one) => lets(one, entry))
  const refusals: Refusal[] = []
  const uses: number[] = []
  for (const policy of policies) {
    const reason =
      policy.guard && GUARDED[policy.guard]?.(state, policies, entry)
    if (!reason) continue
    const exception = usable.find(({ agreement }) => agreement === policy.name)
    if (exception) uses.push(exception.id)
    else refusals.push({ policy, reason })
  }
  return { refusals, uses }
}
