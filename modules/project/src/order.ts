/** What a state is, and which entry is possible in it whatever was agreed. */
import type { Entry, NewEntry, RecordFile } from '@/entries'
import { stopsAfter } from '@/locks'
import { elementId, type PlannedStop } from '@/map'
import { oneSpace, type Stage } from '@/policy'

export interface ElementState {
  proposal: Entry<'proposal'> | undefined
  /** The one that holds. */
  decision: Entry<'decision'> | undefined
  /** The newest proposal that was answered, also if nothing changed. */
  answered: number | null | undefined
}

export interface ProposalState {
  entry: Entry<'proposal'>
  responses: readonly Entry<'response'>[]
}

export interface ExceptionState {
  entry: Entry<'exception'>
  used: boolean
}

export interface State {
  stage: Stage
  /** By name, with the newest proposal and the newest decision. */
  elements: ReadonlyMap<string, ElementState>
  /** All proposals by their numbers, also those that were replaced. */
  proposals: ReadonlyMap<number, ProposalState>
  /** By "policy/question". */
  answers: ReadonlyMap<string, Entry<'answer'>>
  exceptions: readonly ExceptionState[]
  /** What has to be made, sorted by neighborhood. */
  stops: readonly PlannedStop[]
  /** The version that was approved last. */
  approved: string | undefined
}

const NOTHING_YET: ElementState = {
  proposal: undefined,
  decision: undefined,
  answered: undefined,
}

export const elementOf = ({ elements }: State, name: string): ElementState =>
  elements.get(name) ?? NOTHING_YET

export const questionKey = (policy: string, question: string): string =>
  `${policy}/${question}`

const listed = (numbers: readonly number[]): string =>
  numbers.length === 0 ? 'nothing' : `only ${numbers.join(', ')}`

const NEXT: Partial<Record<Stage, Stage>> = {
  kickoff: 'discovery',
  discovery: 'direction',
  rest: 'making',
}

/** The way on where no entry "stage" leads there. */
const WAY_ON: Partial<Record<Stage, string>> = {
  direction: 'The first lock of the design language leads to the making',
  making: 'An approval ends it',
}

function checkStage(state: State, { stage }: { stage: Stage }): void {
  const next = NEXT[state.stage]
  if (next === stage) return
  const wayOn = next ? `Next is "${next}"` : WAY_ON[state.stage]
  throw new Error(
    `The video is at the stage "${state.stage}", so "${stage}" cannot begin. ${wayOn}`
  )
}

const isDesign = (id: string): boolean => id.startsWith(elementId(''))

/** The lock that ends the search for a look. */
export const isFirstDesign = (
  { stage }: State,
  { locks }: Extract<NewEntry, { type: 'lock' }>
): boolean => stage === 'direction' && locks.some(isDesign)

function checkLock(
  { stage, stops }: State,
  { locks, holds, unchanged, fits = {} }: Extract<NewEntry, { type: 'lock' }>
): void {
  const designs = locks.filter(isDesign)
  if (designs.length === 0) return
  if (stage === 'kickoff' || stage === 'discovery') {
    throw new Error(
      `The video is at the stage "${stage}". A design is locked at the stage "direction" at the earliest`
    )
  }
  const isNew = designs.some((id) => !Object.hasOwn(fits, id))
  if (isNew && !unchanged && holds.length === 0) {
    throw new Error(
      'The lock of a design says in "holds" what is true of the video from now on'
    )
  }
  const undecided = stops.find(
    (stop) =>
      stop.element &&
      !unchanged &&
      locks.includes(elementId(stop.name)) &&
      !Object.hasOwn(fits, elementId(stop.name))
  )
  if (undecided) {
    throw new Error(
      `"${undecided.name}" is an element. Lock it with a "decision", which says what was decided`
    )
  }
}

/** The answers belong to the brief. */
function checkAnswer(
  { answers, stops }: State,
  entry: Extract<NewEntry, { type: 'answer' }>
): void {
  const before = answers.get(questionKey(entry.agreement, entry.question))
  const brief = stops.find(({ area, locked }) => area === 'concept' && locked)
  if (!before || !brief) return
  if (oneSpace(before.asked) !== oneSpace(entry.asked)) return
  throw new Error(
    `This was answered in entry ${before.id}, and the answer belongs to "concept/${brief.name}", which is locked. Open that first`
  )
}

function checkDecision(
  state: State,
  { element, proposal, unchanged }: Extract<NewEntry, { type: 'decision' }>
): void {
  const now = elementOf(state, element)
  const newest = now.proposal?.id ?? null
  if (proposal !== newest) {
    throw new Error(
      newest === null
        ? `Nothing was proposed for "${element}", so the proposal must be null and not ${proposal}`
        : `The newest proposal for "${element}" is entry ${newest}, not ${proposal}`
    )
  }
  const { decision, answered } = now
  const locked = state.stops.some(
    (stop) => stop.locked && elementId(element) === `${stop.area}/${stop.name}`
  )
  if (unchanged && !decision) {
    throw new Error(
      `Nothing was decided for "${element}" yet, so it cannot stay unchanged`
    )
  }
  if (answered === newest && locked) {
    throw new Error(
      `"${element}" was decided in entry ${decision?.id}. To decide it anew, add a new proposal first`
    )
  }
}

const AT_REST: readonly string[] = ['stage', 'open', 'change', 'exception']

/** Throws if the state does not allow the entry, whatever the policies say. */
export function checkOrder(state: State, entry: NewEntry): void {
  checkKind(state, entry)
  // The number does not matter here: only whether it is possible
  stopsAfter(state.stops, entry, 0)
}

function checkKind(state: State, entry: NewEntry): void {
  if (entry.heard === 'review') {
    throw new Error(
      'It says "heard": "review", but nothing can prove yet that an entry comes from the review website. Use "chat" for what was said in the chat'
    )
  }
  if (state.stage === 'rest' && !AT_REST.includes(entry.type)) {
    throw new Error(
      'The video is at rest. Take it up again first, with an entry "stage" or "open"'
    )
  }
  switch (entry.type) {
    case 'stage':
      return checkStage(state, entry)
    case 'lock':
      return checkLock(state, entry)
    case 'answer':
      return checkAnswer(state, entry)
    case 'decision':
      return checkDecision(state, entry)
    case 'approve':
      if (state.stage === 'making') return
      throw new Error(
        `The video is at the stage "${state.stage}". Only one in the making, once the design language was locked, can be approved`
      )
    case 'response':
      if ('version' in entry.to || state.proposals.has(entry.to.proposal)) {
        return
      }
      throw new Error(
        `Entry ${entry.to.proposal} is no proposal. Of the entries, ${listed([...state.proposals.keys()])} can be answered`
      )
  }
}

/** Throws if an entry stands in the record of the wrong place. */
export function checkPlace(kind: RecordFile['kind'], entry: NewEntry): void {
  if (entry.type === 'change' && entry.in !== kind) {
    throw new Error(
      `It is a change in the ${entry.in}, and this is the record of the ${kind}`
    )
  }
  if (kind === 'project' && entry.type !== 'change') {
    throw new Error(
      `The record of a project has only changes. A "${entry.type}" belongs to one video`
    )
  }
}
