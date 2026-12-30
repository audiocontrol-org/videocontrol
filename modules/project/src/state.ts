/** The state of a video, which follows from its record and stands nowhere else. */
import { errorMessage } from '@videocontrol/video-core'
import { entryIn, type Entry, type RecordFile } from './entries'
import { stopsAfter } from './locks'
import {
  checkOrder,
  checkPlace,
  elementOf,
  isFirstDesign,
  questionKey,
  type ExceptionState,
  type State,
} from './order'

const START: State = {
  stage: 'kickoff',
  elements: new Map(),
  proposals: new Map(),
  answers: new Map(),
  exceptions: [],
  stops: [],
  approved: undefined,
}

/** Uses up the exceptions that let the entry through. */
function useUp(
  exceptions: readonly ExceptionState[],
  entry: Entry
): readonly ExceptionState[] {
  const uses = 'uses' in entry ? (entry.uses ?? []) : []
  return exceptions.map((exception) =>
    uses.includes(exception.entry.id) ? { ...exception, used: true } : exception
  )
}

/** What the entry itself changes. */
function changes(state: State, entry: Entry): Partial<State> {
  switch (entry.type) {
    case 'stage':
      return { stage: entry.stage }
    case 'lock':
      return isFirstDesign(state, entry) ? { stage: 'making' } : {}
    case 'approve':
      return { stage: 'rest', approved: entry.version }
    case 'open':
      return state.stage === 'rest' ? { stage: 'making' } : {}
    case 'answer': {
      const key = questionKey(entry.agreement, entry.question)
      return {
        answers: new Map(state.answers).set(key, entry),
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
          decision: entry.unchanged ? before.decision : entry,
          answered: entry.proposal,
        }),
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
    case 'map':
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
    return {
      ...state,
      exceptions,
      stops: stopsAfter(state.stops, entry, entry.id),
      ...changes({ ...state, exceptions }, entry),
    }
  }, START)
}
