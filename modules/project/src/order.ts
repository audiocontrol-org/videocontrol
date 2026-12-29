/** What a state is, and which entry is possible in it whatever was agreed. */
import type { Entry, NewEntry, RecordFile } from '@/entries'
import { STAGES, type Stage } from '@/policy'

export interface ElementState {
  proposal: Entry<'proposal'> | undefined
  decision: Entry<'decision'> | undefined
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
  lock: Entry<'lock'> | undefined
  /** By name, with the newest proposal and the newest decision. */
  elements: ReadonlyMap<string, ElementState>
  /** All proposals by their numbers, also those that were replaced. */
  proposals: ReadonlyMap<number, ProposalState>
  /** By "policy/question". */
  answers: ReadonlyMap<string, Entry<'answer'>>
  /** Numbers that were opened by going back, not confirmed or replaced yet. */
  open: readonly number[]
  exceptions: readonly ExceptionState[]
  /** The version that was approved last. */
  approved: string | undefined
}

const NOTHING_YET: ElementState = { proposal: undefined, decision: undefined }

export const elementOf = ({ elements }: State, name: string): ElementState =>
  elements.get(name) ?? NOTHING_YET

export const questionKey = (policy: string, question: string): string =>
  `${policy}/${question}`

/** The numbers of the answers and decisions that hold. */
function holdingNumbers({ answers, elements, open }: State): number[] {
  const decisions = [...elements.values()].flatMap(
    ({ decision }) => decision ?? []
  )
  return [...answers.values(), ...decisions]
    .map(({ id }) => id)
    .filter((id) => !open.includes(id))
    .sort((a, b) => a - b)
}

const listed = (numbers: readonly number[]): string =>
  numbers.length === 0 ? 'nothing' : `only ${numbers.join(', ')}`

const NEXT: Partial<Record<Stage, Stage>> = {
  kickoff: 'discovery',
  discovery: 'direction',
  rest: 'making',
}

const WAY_ON: Record<Stage, string> = {
  kickoff: 'Next is "discovery"',
  discovery: 'Next is "direction"',
  direction: 'A lock leads to the making',
  making: 'An approval ends it',
  rest: 'Next is "making"',
}

function checkStage(state: State, { stage }: { stage: Stage }): void {
  if (NEXT[state.stage] === stage) return
  throw new Error(
    `The video is at the stage "${state.stage}", so "${stage}" cannot begin. ${WAY_ON[state.stage]}`
  )
}

function checkLock({ stage, lock, open }: State): void {
  if (lock) {
    throw new Error(
      `The direction is locked since entry ${lock.id}. To settle something else, go back first`
    )
  }
  if (stage !== 'direction') {
    throw new Error(
      `The video is at the stage "${stage}". Only a direction can be locked`
    )
  }
  if (open.length > 0) {
    throw new Error(
      `These entries are open since going back: ${open.join(', ')}. Confirm or replace each before the lock`
    )
  }
}

function checkDecision(
  state: State,
  { element, proposal }: Extract<NewEntry, { type: 'decision' }>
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
  const { decision } = now
  if (decision?.proposal === newest && !state.open.includes(decision.id)) {
    throw new Error(
      `"${element}" was decided in entry ${decision.id}. To decide it anew, add a new proposal first`
    )
  }
}

function checkGoBack(
  state: State,
  { to, opens }: Extract<NewEntry, { type: 'go-back' }>
): void {
  if (STAGES.indexOf(to) >= STAGES.indexOf(state.stage)) {
    throw new Error(
      `The video is at the stage "${state.stage}", and "${to}" does not come before it`
    )
  }
  const holding = holdingNumbers(state)
  const unknown = opens.filter((id) => !holding.includes(id))
  if (unknown.length > 0) {
    throw new Error(
      `Entry ${unknown.join(', ')} cannot be opened. Of the answers and decisions, ${listed(holding)} can be`
    )
  }
}

const AT_REST: readonly string[] = ['stage', 'go-back', 'change', 'exception']

/** Throws if the order of stages does not allow the entry, whatever the policies say. */
export function checkOrder(state: State, entry: NewEntry): void {
  if (entry.heard === 'review') {
    throw new Error(
      'It says "heard": "review", but nothing can prove yet that an entry comes from the review website. Use "chat" for what was said in the chat'
    )
  }
  if (state.stage === 'rest' && !AT_REST.includes(entry.type)) {
    throw new Error(
      'The video is at rest. Take it up again first, with an entry "stage" or "go-back"'
    )
  }
  switch (entry.type) {
    case 'stage':
      return checkStage(state, entry)
    case 'lock':
      return checkLock(state)
    case 'decision':
      return checkDecision(state, entry)
    case 'go-back':
      return checkGoBack(state, entry)
    case 'approve':
      if (state.stage === 'making') return
      throw new Error(
        `The video is at the stage "${state.stage}". Only one in the making, after the lock, can be approved`
      )
    case 'confirm':
      if (state.open.includes(entry.confirms)) return
      throw new Error(
        `Entry ${entry.confirms} is not open. Of the entries, ${listed(state.open)} can be confirmed`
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

/** Whether an exception was made for such an entry. */
export function lets(
  { lets: named }: Entry<'exception'>,
  entry: NewEntry
): boolean {
  if (named?.type !== entry.type) return false
  return (
    named.element === undefined ||
    ('element' in entry && named.element === entry.element)
  )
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
