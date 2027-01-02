/** What a review is made of, as the pages get it. */
import type { Hold } from '@/screening'
import type { CHOICES, REMARKS } from '@/talk'
import type { Area } from '@videocontrol/project'

export type SceneState = 'planned' | 'sketched' | 'review' | 'locked' | 'opened'

/** Times are in seconds of the song. A picture is named by the id of its file. */
export interface Shot {
  name: string
  from: number
  to: number
  still: number
  what: string
  alt: string
  words: string | undefined
  picture: string
}

export interface Scene {
  name: string
  from: number
  to: number
  what: string
  state: SceneState
  /** What was found when it was examined, if it is open again. */
  finding: string | undefined
  /** Those that the video shows. */
  shots: readonly Shot[]
}

export interface Act {
  /** Null if the video is not thought of in acts. */
  name: string | null
  scenes: readonly Scene[]
}

/** How far the examination of something is. */
export type Found = 'change' | 'here' | 'opened' | 'made' | 'fits' | 'examine'

/** Something that is open again, or several with the same finding. */
export interface Thing {
  name: string
  why: string | undefined
  picture: string | undefined
}

/** One change, and all that has to be examined because of it. */
export interface Opening {
  /** The number of its entry. */
  entry: number
  what: string
  /** Whether nothing like it was locked before. */
  isNew: boolean
  words: string
  at: string
  before: readonly string[]
  now: readonly string[]
  /** How many were examined or made anew, of how many. */
  done: number
  all: number
  findings: readonly { found: Found; things: readonly Thing[] }[]
}

/** Words that hold, and who said when that they do. */
export interface Agreed {
  entry: number
  holds: readonly string[]
  words: string
  at: string
}

export interface Picture {
  name: string
  what: string
  alt: string
  picture: string
}

export type Fate = 'chosen' | 'not chosen' | 'open'

export interface Question {
  about: string
  why: string
  designs: readonly (Seen & { name: string; fate: Fate })[]
}

/** Something in the scrapbook, which is not part of the video. */
export interface Scrap {
  /** Never changes, because comments and rounds name it. */
  id: string
  name: string
  note: string | undefined
  is:
    | { type: 'picture'; file: string; alt: string }
    | { type: 'film'; file: string; still: string; length: number }
    | {
        type: 'sound'
        file: string
        length: number
        /** From 0 to 100, at equal distances. */
        loudness: readonly number[]
      }
    | { type: 'note'; text: string }
    /** Its file is not on this computer. */
    | { type: 'missing'; path: string }
  /** Only the director sees it then. */
  isKept: boolean
  /** What shows it besides the scrapbook. */
  namedIn: { by: 'round'; round: number } | { by: 'foundations' } | undefined
  /** Undefined if nobody was asked about it. */
  fate: Fate | undefined
}

/** What stands for something: a picture by its file, or a scrap by its id. */
export type Seen = { picture: string; alt: string } | { scrap: string }

export interface ScrapGroup {
  name: string
  at: string
  says: string | undefined
  scraps: readonly Scrap[]
}

export interface Review {
  /** The id of what was published. Null on the computer where it is made. */
  edition: string | null
  title: string
  stage: string
  /** The length of the song, as far as the scenes say. */
  length: number
  /** What the video shows. Undefined if no video was kept yet. */
  video: { from: number; to: number; version: string } | undefined
  acts: readonly Act[]
  map: readonly Area[]
  openings: readonly Opening[]
  agreed: readonly Agreed[]
  /** In Markdown. Undefined as long as nobody has written it. */
  story?: string
  documents: readonly { name: string; note: string | undefined; text: string }[]
  assets: readonly Picture[]
  questions: readonly Question[]
  /** The newest first. */
  scrapbook: readonly ScrapGroup[]
  /** How many scraps are not in this copy. Only the director learns of it. */
  keptBack: number
  /** The oldest first. */
  rounds: readonly Round[]
  /** Where its files are, by their ids. Undefined if the gate has them. */
  addresses?: Readonly<Record<string, string>>
  /** What the director can lock on the page now. */
  lockable: readonly Lockable[]
  /** The number of the last entry in the record. */
  entry: number
}

/** Something that one press locks. */
export interface Lockable {
  /** Names of stops, such as "renders/Chorus 1". */
  locks: readonly string[]
  /** Such as "Chorus 1, still and video". */
  title: string
  /** What has to be looked at again then, in the same way. May be empty. */
  opens: string
  /** It was locked before, and still fits as it is. */
  isAgain: boolean
  /** Undefined if it is about several scenes, or none. */
  scene: string | undefined
  /** Another one if what the page shows of it is not the same any more. */
  mark: string
}

/** A decision that belongs to the options of an item. */
export interface Decision {
  /** The number of the proposal. */
  proposal: number
  /** As above. Undefined if it cannot be decided any more. */
  opens: string | undefined
  decided: { what: string; at: string } | undefined
  /** Another one if the options are not the same any more. */
  mark: string
}

/** What the director can press. */
export type Press =
  | { type: 'lock'; locks: string[] }
  | { type: 'decide'; proposal: number; option: string }

/** With what the person has seen when they pressed. */
export interface SentPress {
  press: Press
  version: string | null
  entry: number
  /** That of what was pressed. */
  mark: string
}

/** Who sends a request, as far as a login service vouches for it. */
export interface Account {
  /** Never changes. */
  readonly id: string
  readonly name: string
  readonly isDirector: boolean
  readonly mayWrite: boolean
  /** Whether they can log out, which nobody can on their own computer. */
  readonly isLoggedIn: boolean
}

/** What a comment is about. Names, because the numbers of scenes can change. */
export type About =
  | { type: 'item'; round: number; item: string }
  | { type: 'shot'; shot: string }
  | { type: 'scene'; scene: string }
  | { type: 'scrap'; scrap: string }
  | { type: 'video' }

export type Remark = (typeof REMARKS)[number]
/** Words that nobody has said the kind of are "text". */
export type Kind = Remark | 'text' | (typeof CHOICES)[number]

export interface Answer {
  about: About
  kind: Kind
  option: string | null
  text: string
  /** The second of the song that words about the whole video are about. */
  moment?: number
}

/** What the page sends. */
export interface Sent extends Answer {
  /** The one that the person sees. */
  version: string | null
  /** The same of the whole review. */
  edition: string | null
  /** Made by the page, so that nothing counts twice if it is sent twice. */
  key: string
}

/** Why others do not see a comment yet. */
export interface Waits {
  is: 'waiting' | 'held' | 'kept back'
  /** Only the director learns it. */
  reason: Hold | null
}

export interface Comment extends Answer {
  id: number
  at: string
  by: { id: string; name: string; isDirector: boolean }
  version: string | null
  /** Those from before there were keys have none. */
  key?: string
  /** Undefined if everybody may read it. */
  waits?: Waits
}

/** Something that the director pressed online. The project gets it later. */
export interface Pressing {
  press: Press
  at: string
  state: 'waiting' | 'recorded' | 'not possible'
  why: string | null
}

/** Comments that somebody does not see yet. */
export interface Hidden {
  about: About
  names: readonly string[]
}

export interface Item {
  id: string
  name: string
  scenes: readonly string[]
  says: string
  asks: string | undefined
  answers: readonly Comment[]
  /** The name of the shot that shows it. */
  shot: string | undefined
  /** Undefined also while the video does not show the shot. */
  now: Seen | undefined
  before: Seen | undefined
  options: readonly (Seen & { name: string })[]
  /** What the options are about, if one of them can be locked. */
  element: string | undefined
  decision: Decision | undefined
}

export interface Round {
  number: number
  title: string
  at: string
  says: string
  items: readonly Item[]
}

export interface Talk {
  comments: readonly Comment[]
  hidden: readonly Hidden[]
}

/** What the pages get: the review, who looks at it, and what they may read. */
export interface Shown extends Review, Talk {
  /** Only for the director. */
  pressed: readonly Pressing[]
  me: Account
}
