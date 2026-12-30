/** What a review is made of, as the pages get it. */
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
  designs: readonly {
    name: string
    alt: string
    fate: Fate
    picture: string
  }[]
}

export interface Review {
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
  documents: readonly { name: string; note: string | undefined; text: string }[]
  assets: readonly Picture[]
  questions: readonly Question[]
}
