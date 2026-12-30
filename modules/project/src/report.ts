/** What the status says, in the words of those who make a video. */
import type { Entry } from '@/entries'
import { isChecked, standing, unanswered } from '@/guards'
import { stopId } from '@/map'
import type { State } from '@/order'
import { NO_REASON, type Policy } from '@/policy'
import type { Area, Stop, StopState } from '@/work'

export interface StatusView {
  /** The name of the folder. */
  name: string
  /** Undefined for a project of several videos, which has no stage. */
  state: State | undefined
  entries: readonly Entry[]
  policies: readonly Policy[]
  /** Empty for a project of several videos. */
  map: readonly Area[]
  /** Versions that something was decided about and whose video is gone. */
  gone: readonly string[]
}

const day = ({ at }: Entry): string => at.slice(0, 10)

const FROM = {
  chat: 'said in the chat',
  review: 'pressed on the review page',
} as const

/** A heading with its lines, or nothing if there are none. */
const part = (heading: string, lines: readonly string[]): string[] =>
  lines.length === 0
    ? []
    : ['', `${heading}:`, ...lines.map((line) => `- ${line}`)]

/** What an entry says, in a few words. */
function gist(entry: Entry): string {
  switch (entry.type) {
    case 'stage':
      return `the stage "${entry.stage}" begins`
    case 'answer':
      return `${entry.agreement}, ${entry.asked} ${entry.answer}`
    case 'lock':
      return `locked: ${entry.settled.join('; ')}`
    case 'proposal':
      return `proposed for ${entry.element}: ${entry.recommends}`
    case 'decision':
      return `decided for ${entry.element}: ${entry.decided}`
    case 'exception':
      return `an exception to ${entry.agreement}: ${entry.case}`
    case 'change':
      return entry.after === null
        ? `${entry.agreement} is left out from now on`
        : `${entry.agreement} is ${entry.before === null ? 'new' : 'different from now on'}`
    case 'go-back':
      return `back to the stage "${entry.to}"`
    case 'map':
      return `the map: ${mapGist(entry)}`
    case 'confirm':
      return `entry ${entry.confirms} still holds`
    case 'approve':
      return `version ${entry.version} is approved`
    case 'response':
      return `${entry.by} answered ${
        'proposal' in entry.to
          ? `entry ${entry.to.proposal}`
          : `version ${entry.to.version}`
      }: ${entry.answer}`
  }
}

/** What an entry does to the map. */
function mapGist({
  adds = [],
  drops = [],
  settles = [],
  reopens = [],
}: Entry<'map'>): string {
  const all = [
    ['added', adds.map(stopId)],
    ['dropped', drops],
    ['settled', settles],
    ['opened again', reopens],
  ] as const
  return all
    .flatMap(([what, ids]) =>
      ids.length === 0 ? [] : `${what} ${ids.join(', ')}`
    )
    .join('; ')
}

const withNumber = (entry: Entry): string => `entry ${entry.id}, ${gist(entry)}`

const NOT_SETTLED: readonly [StopState, string][] = [
  ['made', 'Made'],
  ['here', 'We are here'],
  ['open', 'To come'],
]

function areaLine({ title, stops }: Area): string {
  const settled = stops.filter(({ state }) => state === 'settled').length
  if (settled === stops.length) return `${title}: settled`
  const named = ({ name, added }: Stop) =>
    added ? `${name} (added later)` : name
  const rest = NOT_SETTLED.flatMap(([state, what]) => {
    const names = stops.filter((stop) => stop.state === state).map(named)
    return names.length === 0 ? [] : `${what}: ${names.join(', ')}`
  })
  return [`${title}: ${settled} of ${stops.length} settled`, ...rest].join('. ')
}

const mapLines = (map: readonly Area[]): string[] =>
  part(
    'The map',
    map.flatMap((area) => (area.stops.length === 0 ? [] : areaLine(area)))
  )

function stateLines(
  state: State,
  entries: readonly Entry[],
  map: readonly Area[]
): string[] {
  const { stage, lock, approved, elements, open, proposals } = state
  const approval = entries.filter(({ type }) => type === 'approve').at(-1)
  const all = [...elements]
  const waiting = all.flatMap(([element, { proposal, decision }]) => {
    if (!proposal || decision?.proposal === proposal.id) return []
    const responses = proposals.get(proposal.id)?.responses ?? []
    return [
      `${element} (entry ${proposal.id}): ${proposal.recommends}. ${proposal.asks}`,
      ...responses.map(({ by, answer }) => `  ${by} answered: ${answer}`),
    ]
  })
  const decided = all.flatMap(([element, { decision }]) =>
    decision && !open.includes(decision.id)
      ? `${element} (entry ${decision.id}): ${decision.decided}`
      : []
  )
  return [
    `Stage: ${stage}`,
    ...(lock
      ? part(
          `Locked since ${day(lock)} (entry ${lock.id}, ${FROM[lock.heard]}${lock.version === null ? '' : `, version ${lock.version}`})`,
          lock.settled
        )
      : []),
    ...(approval && approved !== undefined
      ? [
          '',
          `Approved: version ${approved} on ${day(approval)} (entry ${approval.id}, ${FROM[approval.heard]})`,
        ]
      : []),
    ...mapLines(map),
    ...part(
      'Open again since going back, to confirm or replace',
      entries.filter(({ id }) => open.includes(id)).map(withNumber)
    ),
    ...part('Waiting for a decision', waiting),
    ...part('Decided', decided),
  ]
}

function policyLines(
  policies: readonly Policy[],
  state: State | undefined
): string[] {
  const now = policies.filter(
    ({ stages }) => !state || stages.includes(state.stage)
  )
  return part(
    state ? 'What we agreed, as far as it matters now' : 'What we agreed',
    now.map((policy) => {
      const { name, title, intent, practice } = policy
      return [
        `${name}: ${title}`,
        `  Why: ${intent ?? NO_REASON}`,
        ...(practice ?? '').split('\n').flatMap((line) => line && `  ${line}`),
        isChecked(policy)
          ? '  (the tool checks this)'
          : '  (nobody checks this but you)',
      ].join('\n')
    })
  )
}

/** Parts that have nothing to say are left out. */
export function statusText({
  name,
  state,
  entries,
  policies,
  map,
  gone,
}: StatusView): string {
  return [
    name,
    ...(state
      ? stateLines(state, entries, map)
      : ['A project of several videos']),
    ...part(
      'Its video is gone from the folder "versions", so look for a copy',
      gone
    ),
    ...policyLines(policies, state),
    ...part(
      'Exceptions that still stand',
      state ? standing(state, policies).map(withNumber) : []
    ),
    ...part(
      'Questions without an answer',
      state
        ? unanswered(state, policies).map(
            ({ policy, question }) =>
              `${policy.name}, ${question.id}: ${question.ask}`
          )
        : []
    ),
    ...part('Newest entries', entries.slice(-5).map(withNumber)),
    '',
  ].join('\n')
}
