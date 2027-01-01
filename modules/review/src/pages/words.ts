/** What the pages say about states, and about each neighborhood of the map. */
import type { Area, Stop } from '@videocontrol/project'
import { isOpenAgain, stateText, WORDS } from '@/states'
import { scenesOf } from '@/scenes'
import type { Comment, Fate, Found, Kind, Review, SceneState } from '@/view'

export const STATES: Record<SceneState, { label: string; means: string }> = {
  locked: { label: 'Locked', means: 'The director has locked it' },
  opened: {
    label: 'Open again',
    means: 'Something that it was made for was opened',
  },
  review: {
    label: 'In review',
    means: 'It is in the video, and we work on it',
  },
  sketched: {
    label: 'Sketched',
    means: 'There is a still, and it is not in the video yet',
  },
  planned: {
    label: 'Planned',
    means: 'We know what happens, and nothing is drawn',
  },
}
export const STATE_ORDER: readonly SceneState[] = [
  ...(['locked', 'opened', 'review', 'sketched', 'planned'] as const),
]

/** What the first part of the page shows: without a video, the scenes. */
export const firstTitle = (review: Pick<Review, 'video' | 'acts'>): string =>
  review.video || scenesOf(review).length === 0 ? 'The video' : 'The scenes'

/** The heading above what was found, such as "Has to change". */
export function foundText(found: Found): string {
  const text = found === 'made' ? 'made anew' : WORDS[found]
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const FATES: Record<Fate, string> = {
  chosen: 'Chosen',
  'not chosen': 'Not chosen',
  open: 'Not decided yet',
}

/** How a stop is drawn. There are fewer looks than states. */
export type StopLook = 'locked' | 'opened' | 'made' | 'open' | 'here'

export function lookOf(stop: Pick<Stop, 'state' | 'here'>): StopLook {
  if (stop.here) return 'here'
  if (isOpenAgain(stop)) return 'opened'
  return stop.state === 'locked' || stop.state === 'made' ? stop.state : 'open'
}

export const stopText = (stop: Stop): string =>
  isOpenAgain(stop) && !stop.here && stop.state !== 'opened'
    ? stateText(`${stop.name}, ${WORDS.opened}`, stop)
    : stateText(stop.name, stop)

export function countText(stops: readonly Stop[]): string {
  const locked = stops.filter(({ state }) => state === 'locked').length
  if (stops.length === 0) return ''
  return locked === stops.length
    ? 'Locked'
    : `${locked} of ${stops.length} locked`
}

/** The one line below a neighborhood: the most important thing about it. */
export function areaText({ stops }: Pick<Area, 'stops'>): string {
  const here = stops.find((stop) => stop.here)
  if (here) return stopText(here)
  const open = stops.filter((stop) => lookOf(stop) === 'opened').length
  if (open > 0) return `${open} open again`
  const added = stops.filter((stop) => stop.added)
  if (added.length === 1) return `Added: ${added[0].name}`
  return added.length > 1 ? `${added.length} added` : countText(stops)
}

/** How a whole neighborhood is drawn where there is no room for its stops. */
export function areaLook({ stops }: Pick<Area, 'stops'>): StopLook {
  const looks = stops.map(lookOf)
  if (looks.every((look) => look === 'locked')) return 'locked'
  for (const look of ['here', 'opened'] as const)
    if (looks.includes(look)) return look
  return looks.some((look) => look !== 'open') ? 'made' : 'open'
}

/** Where to see what was made for a stop. */
export function placeOfStop({ acts }: Review, area: Area, stop: Stop): string {
  switch (area.id) {
    case 'kickoff':
    case 'concept':
      return 'foundations#documents'
    case 'discovery':
    case 'directions':
      return 'foundations#designs'
    case 'story':
      return 'foundations#scenes'
    case 'storyboard':
    case 'renders': {
      const names = scenesOf({ acts }).map(({ name }) => name)
      const index = names.indexOf(stop.name)
      return index === -1 ? './#storyboard' : `./#${sceneId(index)}`
    }
  }
}

export const sceneId = (index: number): string => `scene-${index + 1}`
export const shotId = (picture: string): string =>
  `shot-${picture.replace(/\D/g, '')}`

/** Such as "Act 2, Far out". Acts without names are not shown. */
export const actText = (name: string | null, index: number): string =>
  name === null ? '' : `Act ${index + 1}, ${name}`

/** Such as "30 December". A day without a time is the same day everywhere. */
export const dayText = (at: string): string =>
  new Date(at.length > 10 ? at : `${at}T00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
  })

export type Block =
  | { kind: 'heading' | 'text'; text: string }
  | { kind: 'list'; items: readonly string[] }
  | {
      kind: 'table'
      head: readonly string[]
      rows: readonly (readonly string[])[]
    }

/** What is between the bars of a line in a table. */
const cellsOf = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim())

/**
 * The headings, lists, tables and paragraphs of a document in Markdown, without
 * a title that is the same as `name`.
 */
export function blocksOf(text: string, name?: string): Block[] {
  const blocks = text
    .replace(/^---\r?\n[^]*?\n---\r?\n/, '')
    .split(/\r?\n\s*\r?\n|(?<=^#.*)\r?\n|(?<=^[^|\n].*)\r?\n(?=\|)/m)
    .flatMap((part): Block[] => {
      const trimmed = part.trim()
      if (trimmed === '') return []
      const heading = /^#+\s+(.*)$/.exec(trimmed)
      if (heading) return [{ kind: 'heading', text: heading[1] }]
      const [head, line, ...rows] = trimmed.split(/\r?\n/)
      if (line !== undefined && /^\|[\s|:-]*-[\s|:-]*$/.test(line))
        return [{ kind: 'table', head: cellsOf(head), rows: rows.map(cellsOf) }]
      if (!/^[-*] /.test(trimmed)) return [{ kind: 'text', text: trimmed }]
      const items = trimmed.split(/\n[-*] /).map((item) => item.trim())
      return [{ kind: 'list', items: [items[0].slice(2), ...items.slice(1)] }]
    })
  const [first] = blocks
  const isNamed =
    first?.kind === 'heading' &&
    first.text.toLowerCase() === name?.toLowerCase()
  return isNamed ? blocks.slice(1) : blocks
}

export const KINDS: Record<Kind, string> = {
  like: 'Thumbs up',
  dislike: 'Thumbs down',
  'taken back': 'Took their thumb back',
  problem: 'This does not work for me',
  idea: 'An idea',
  question: 'A question',
  nothing: 'Nothing to add',
  // The words speak for themselves
  text: '',
  choice: 'Chosen',
  neither: 'None of them',
}

/** What kind of comment it is, or what was chosen. */
export const saidText = ({
  kind,
  option,
}: Pick<Comment, 'kind' | 'option'>): string => option ?? KINDS[kind]

/** What is said before the words. A thumb stands at the picture already. */
export const labelOf = (one: Pick<Comment, 'kind' | 'option' | 'text'>) =>
  one.kind === 'like' && one.text !== '' ? '' : saidText(one)

/** Such as "2 comments". */
export const commentsText = (count: number): string =>
  count === 1 ? '1 comment' : `${count} comments`

/** Such as "Sam, Mika and Robin". */
export const listText = (names: readonly string[]): string =>
  names.length < 2
    ? names.join()
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

/** So many names fit beside a thumb on a phone. */
export const MOST_NAMES = 3
/** Such as "Sam, Mika and others". There is always more than one other. */
export const someText = (names: readonly string[]): string => {
  if (names.length <= MOST_NAMES) return listText(names)
  const first = names.slice(0, Math.min(MOST_NAMES, names.length - 2))
  return listText([...first, 'others'])
}
