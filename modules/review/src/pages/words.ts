/** What the pages say about states, and about each neighborhood of the map. */
import type { Area, Stop } from '@videocontrol/project'
import type { Fate, Found, Review, SceneState } from '@/view'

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

export const FOUND: Record<Found, string> = {
  change: 'Has to change',
  here: 'We are here',
  open: 'Open',
  made: 'Made anew',
  fits: 'Still fits',
  examine: 'Not looked at yet',
}

export const FATES: Record<Fate, string> = {
  chosen: 'Chosen',
  'not chosen': 'Not chosen',
  open: 'Not decided yet',
}

const STOPS: Record<Stop['state'], string> = {
  locked: 'locked',
  opened: 'open again',
  examine: 'open again, not looked at yet',
  fits: 'open again, still fits',
  change: 'open again, has to change',
  made: 'not locked yet',
  open: 'still to come',
}

/** How a stop is drawn. There are fewer looks than states. */
export type StopLook = 'locked' | 'opened' | 'made' | 'open' | 'here'

export function lookOf({
  state,
  here,
}: Pick<Stop, 'state' | 'here'>): StopLook {
  if (here) return 'here'
  return state === 'examine' || state === 'fits' || state === 'change'
    ? 'opened'
    : state
}

export const stopText = (stop: Stop): string =>
  `${stop.name}, ${stop.here ? 'we are here' : STOPS[stop.state]}`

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
      return '/foundations#documents'
    case 'discovery':
    case 'directions':
      return '/foundations#designs'
    case 'story':
      return '/foundations#scenes'
    case 'storyboard':
    case 'renders': {
      const names = acts.flatMap(({ scenes }) => scenes.map(({ name }) => name))
      const index = names.indexOf(stop.name)
      return index === -1 ? '/#storyboard' : `/#${sceneId(index)}`
    }
  }
}

export const sceneId = (index: number): string => `scene-${index + 1}`
export const shotId = (picture: string): string =>
  `shot-${picture.replace(/\D/g, '')}`

/** Such as "Act 2, Far out". Acts without names are not shown. */
export const actText = (name: string | null, index: number): string =>
  name === null ? '' : `Act ${index + 1}, ${name}`

/** Such as "30 December". */
export const dayText = (at: string): string =>
  new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })

export type Block =
  | { kind: 'heading' | 'text'; text: string }
  | { kind: 'list'; items: readonly string[] }

/** The headings, lists and paragraphs of a document in Markdown. */
export function blocksOf(text: string): Block[] {
  return text
    .replace(/^---\r?\n[^]*?\n---\r?\n/, '')
    .split(/\r?\n\s*\r?\n|(?<=^#.*)\r?\n/m)
    .flatMap((part): Block[] => {
      const trimmed = part.trim()
      if (trimmed === '') return []
      const heading = /^#+\s+(.*)$/.exec(trimmed)
      if (heading) return [{ kind: 'heading', text: heading[1] }]
      if (!/^[-*] /.test(trimmed)) return [{ kind: 'text', text: trimmed }]
      const items = trimmed.split(/\n[-*] /).map((item) => item.trim())
      return [{ kind: 'list', items: [items[0].slice(2), ...items.slice(1)] }]
    })
}
