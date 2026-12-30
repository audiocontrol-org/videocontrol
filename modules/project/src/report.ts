/** What the status says, in the words of those who make a video. */
import type { Entry } from '@/entries'
import { isChecked, standing, unanswered } from '@/guards'
import { findStop, stopId } from '@/map'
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
      return `locked ${entry.locks.join(', ')}${entry.unchanged ? ' as before' : ''}${entry.holds.length === 0 ? '' : `: ${entry.holds.join('; ')}`}`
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
    case 'open':
      return `opened ${entry.opens.join(', ')}`
    case 'map':
      return `the map: ${mapGist(entry)}`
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

/** What an entry does to the map, in the order in which it happens. */
const mapGist = ({ adds = [], drops = [] }: Entry<'map'>): string =>
  [
    ...(drops.length === 0 ? [] : [`dropped ${drops.join(', ')}`]),
    ...(adds.length === 0 ? [] : [`added ${adds.map(stopId).join(', ')}`]),
  ].join('; ')

const withNumber = (entry: Entry): string => `entry ${entry.id}, ${gist(entry)}`

const NOT_LOCKED = {
  opened: 'open again',
  examine: 'to examine',
  change: 'has to change',
  fits: 'still fits',
  made: 'made',
  open: 'to come',
} as const satisfies Record<Exclude<StopState, 'locked'>, string>

const capital = (text: string): string =>
  text.slice(0, 1).toUpperCase() + text.slice(1)

function areaLine({ title, stops }: Area): string {
  const locked = stops.filter(({ state }) => state === 'locked').length
  if (locked === stops.length) return `${title}: locked`
  const named = ({ name, added }: Stop) =>
    added ? `${name} (added later)` : name
  const here = stops.flatMap((stop) =>
    stop.here && stop.state !== 'locked'
      ? `We are here: ${named(stop)}${stop.state === 'open' ? '' : `, ${NOT_LOCKED[stop.state]}`}`
      : []
  )
  const rest = Object.entries(NOT_LOCKED).map(([state, what]) => {
    const names = stops
      .filter((stop) => stop.state === state && !stop.here)
      .map(named)
    return names.length === 0 ? '' : `${capital(what)}: ${names.join(', ')}`
  })
  return [`${title}: ${locked} of ${stops.length} locked`, ...here, ...rest]
    .filter((part) => part !== '')
    .join('. ')
}

const mapLines = (map: readonly Area[]): string[] =>
  part(
    'The map',
    map.flatMap((area) => (area.stops.length === 0 ? [] : areaLine(area)))
  )

const termsOf = (stops: State['stops']): ReadonlySet<number> =>
  new Set(stops.flatMap(({ terms }) => terms ?? []))

function stateLines(
  state: State,
  entries: readonly Entry[],
  map: readonly Area[]
): string[] {
  const { stage, approved, elements, proposals, stops } = state
  /** The entries whose words hold, because what they are about is locked. */
  const holding = termsOf(stops.filter(({ locked }) => locked))
  /** Those that held until it was opened, and that the work is examined against. */
  const held = termsOf(stops.filter(({ locked }) => !locked))
  const due = map
    .flatMap((area) => area.stops)
    .filter(({ state }) => ['examine', 'fits', 'change'].includes(state))
  const causes = new Set(due.map(({ id }) => findStop(stops, id).causes.at(-1)))
  const approval = entries.filter(({ type }) => type === 'approve').at(-1)
  const all = [...elements]
  const waiting = all.flatMap(([element, { proposal, answered }]) => {
    if (!proposal || answered === proposal.id) return []
    const responses = proposals.get(proposal.id)?.responses ?? []
    return [
      `${element} (entry ${proposal.id}): ${proposal.recommends}. ${proposal.asks}`,
      ...responses.map(({ by, answer }) => `  ${by} answered: ${answer}`),
    ]
  })
  const decidedIn = (terms: ReadonlySet<number>) =>
    all.flatMap(([element, { decision }]) =>
      decision && terms.has(decision.id)
        ? `${element} (entry ${decision.id}): ${decision.decided}`
        : []
    )
  return [
    `Stage: ${stage}`,
    ...entries.flatMap((entry) => {
      if (
        entry.type !== 'lock' ||
        !(holding.has(entry.id) || held.has(entry.id))
      )
        return []
      const heading = holding.has(entry.id)
        ? `Locked since ${day(entry)} (`
        : 'Held until it was opened ('
      return part(
        `${heading}entry ${entry.id}, ${FROM[entry.heard]}${entry.version === null ? '' : `, version ${entry.version}`})`,
        entry.holds
      )
    }),
    ...(approval && approved !== undefined
      ? [
          '',
          `Approved: version ${approved} on ${day(approval)} (entry ${approval.id}, ${FROM[approval.heard]})`,
        ]
      : []),
    ...mapLines(map),
    ...part(
      'Opened, and not locked again yet',
      stops.flatMap((stop) => {
        const entry = entries.find(({ id }) => id === stop.openedBy)
        return entry
          ? `${stopId(stop)} (entry ${entry.id}): ${entry.words}`
          : []
      })
    ),
    ...part(
      'Has to be examined because of',
      entries.filter(({ id }) => causes.has(id)).map(withNumber)
    ),
    ...part('Waiting for a decision', waiting),
    ...part('Decided', decidedIn(holding)),
    ...part('Decided before, and open now', decidedIn(held)),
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
