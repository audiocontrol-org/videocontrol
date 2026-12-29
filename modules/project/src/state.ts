/** The state of a video, which follows from its record and stands nowhere else. */
import { errorMessage } from '@videocontrol/video-core'
import { entryIn, type Entry, type RecordFile } from '@/entries'
import {
  checkOrder,
  checkPlace,
  elementOf,
  lets,
  questionKey,
  type ExceptionState,
  type State,
} from '@/order'

const START: State = {
  stage: 'kickoff',
  lock: undefined,
  elements: new Map(),
  proposals: new Map(),
  answers: new Map(),
  open: [],
  exceptions: [],
  approved: undefined,
}

/** Uses up one exception to each policy, if it was made for this entry. */
function useUp(
  exceptions: readonly ExceptionState[],
  entry: Entry
): readonly ExceptionState[] {
  const done = new Set<string>()
  return exceptions.map((exception) => {
    const { agreement } = exception.entry
    if (
      exception.used ||
      done.has(agreement) ||
      !lets(exception.entry, entry)
    ) {
      return exception
    }
    done.add(agreement)
    return { ...exception, used: true }
  })
}

const without = (
  open: readonly number[],
  replaced: number | undefined
): readonly number[] => open.filter((id) => id !== replaced)

/** What the entry itself changes. */
function changes(state: State, entry: Entry): Partial<State> {
  switch (entry.type) {
    case 'stage':
      return { stage: entry.stage }
    case 'lock':
      return { stage: 'making', lock: entry }
    case 'approve':
      return { stage: 'rest', approved: entry.version }
    case 'confirm':
      return { open: without(state.open, entry.confirms) }
    case 'go-back':
      return {
        stage: entry.to,
        lock: entry.to === 'making' ? state.lock : undefined,
        open: [...state.open, ...entry.opens],
      }
    case 'answer': {
      const key = questionKey(entry.agreement, entry.question)
      return {
        answers: new Map(state.answers).set(key, entry),
        open: without(state.open, state.answers.get(key)?.id),
      }
    }
    case 'proposal': {
      const element = { ...elementOf(state, entry.element), proposal: entry }
      return {
        elements: new Map(state.elements).set(entry.element, element),
        proposals: new Map(state.proposals).set(entry.id, {
          entry,
          responses: [],
        }),
      }
    }
    case 'decision': {
      const before = elementOf(state, entry.element)
      return {
        elements: new Map(state.elements).set(entry.element, {
          ...before,
          decision: entry,
        }),
        open: without(state.open, before.decision?.id),
      }
    }
    case 'response': {
      if (!('proposal' in entry.to)) return {}
      const { proposal } = entry.to
      const answered = state.proposals.get(proposal)
      if (!answered) return {}
      return {
        proposals: new Map(state.proposals).set(proposal, {
          ...answered,
          responses: [...answered.responses, entry],
        }),
      }
    }
    case 'exception':
      return { exceptions: [...state.exceptions, { entry, used: false }] }
    case 'change':
      return {}
  }
}

/** Plays the entries through, and throws at one that is not possible at its place. */
export function stateOf({ kind, entries }: RecordFile, file: string): State {
  return entries.reduce((state, entry) => {
    try {
      checkPlace(kind, entry)
      checkOrder(state, entry)
    } catch (error) {
      throw new Error(`${entryIn(file, entry.id)}: ${errorMessage(error)}`)
    }
    const exceptions = useUp(state.exceptions, entry)
    return { ...state, exceptions, ...changes({ ...state, exceptions }, entry) }
  }, START)
}
