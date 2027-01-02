/** What was written, for all parts of the page, and a way to write. */
import { createContext, useContext, useEffect, useState } from 'react'
import { errorMessage } from '@videocontrol/video-core'
import { randomKey } from '@/hash'
import { aboutKey, isChoice } from '@/talk'
import type {
  About,
  Account,
  Answer,
  Comment,
  Press,
  Pressing,
  Sent,
  SentPress,
  Shown,
  Talk,
} from '@/view'

interface Talking
  extends Talk, Pick<Shown, 'rounds' | 'scrapbook' | 'addresses'> {
  me: Account
  edition: string | null
  /** Tells drafts for different videos apart. */
  title: string
  /** With the same key it counts once, however often it is sent. */
  send(answer: Answer, key: string): Promise<void>
  /** Lets a comment through that waits, or keeps it back. */
  judge(key: string, passes: boolean): Promise<void>
  /** Keeps a scrap from others, or shares it, if one is the director. */
  keep(scrap: string, isKept: boolean): Promise<void>
  pressed: readonly Pressing[]
  /** Decides something, if one is the director. */
  press(press: Press, mark: string): Promise<void>
}

export const TalkingContext = createContext<Talking | undefined>(undefined)

export function useTalking(): Talking {
  const talking = useContext(TalkingContext)
  if (!talking) throw new Error('This part is outside of the review')
  return talking
}

async function post(path: string, body: object): Promise<Response> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(await response.text())
  return response
}

/** Sends a comment, and returns what one may read from then on. */
export const sendComment = async (sent: Sent): Promise<Talk> =>
  (await post('comments', sent)).json()

/** Decides whether others get a comment, and returns the same. */
export const sendJudgement = async (
  key: string,
  passes: boolean
): Promise<Talk> => (await post('screened', { key, passes })).json()

/** Sends a decision, and returns the review as it is then. */
export const sendPress = async (sent: SentPress): Promise<Shown> =>
  (await post('decisions', sent)).json()

/** Keeps a scrap from others, or shares it, and returns the review as it is then. */
export const sendKeeping = async (
  scrap: string,
  isKept: boolean
): Promise<Shown> => (await post('scrapbook', { scrap, isKept })).json()

/** Sends, and says that it is on its way or why it did not work. */
export function useSending() {
  const { send, press, judge, keep } = useTalking()
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string>()
  /** Whether it has arrived. */
  async function arrives(work: Promise<void>): Promise<boolean> {
    setSending(true)
    setProblem(undefined)
    try {
      await work
      return true
    } catch (error) {
      setProblem(`It was not sent: ${errorMessage(error)}`)
      return false
    } finally {
      setSending(false)
    }
  }
  return {
    ...{ sending, problem },
    send: (answer: Answer, key = randomKey()) => arrives(send(answer, key)),
    judge: (key: string, passes: boolean) => arrives(judge(key, passes)),
    press: (one: Press, mark: string) => arrives(press(one, mark)),
    keep: (scrap: string, isKept: boolean) => arrives(keep(scrap, isKept)),
  }
}

/** What somebody may read about one thing. */
export function talkAbout({ comments, hidden }: Talk, about: About) {
  const key = aboutKey(about)
  return {
    comments: comments.filter((one) => aboutKey(one.about) === key),
    hidden: hidden.find((one) => aboutKey(one.about) === key)?.names ?? [],
  }
}

/** Who wrote it, for the one who looks. */
export const writerOf = ({ by }: Pick<Comment, 'by'>, me: Account): string =>
  by.id === me.id ? 'You' : by.name

/** The option that somebody has chosen, null for none of them. */
export const choiceOf = (
  comments: readonly Comment[],
  me: Account
): string | null | undefined =>
  comments.find((one) => one.by.id === me.id && isChoice(one))?.option

export interface Draft {
  text: string
  /** Null if it was left out. Without one, it is where the video is. */
  moment?: number | null
  /** The video that the time is from. */
  version?: string
  /** A new one for every change, because the gate takes each only once. */
  key?: string
}
const EMPTY: Draft = { text: '' }
/** Tells all lines about the same thing that it was sent. */
const CLEARED = 'draft cleared'

/** What was typed about one thing. The browser keeps it until it is sent. */
export function useDraft(about: About) {
  const { title, me } = useTalking()
  // Several videos at one place can have the same title
  const video = [new URL('.', location.href).pathname, title]
  const key = `draft ${JSON.stringify([...video, me.id])} ${aboutKey(about)}`
  const [draft, setDraft] = useState<Draft>(() => {
    const kept = localStorage.getItem(key)
    return kept === null ? EMPTY : JSON.parse(kept)
  })
  useEffect(() => {
    const follow = (event: Event) => {
      if (event instanceof CustomEvent && event.detail === key) setDraft(EMPTY)
    }
    addEventListener(CLEARED, follow)
    return () => removeEventListener(CLEARED, follow)
  }, [key])
  return {
    draft,
    isBegun: draft.text !== '',
    change(next: Partial<Draft>) {
      const changed = { ...draft, key: randomKey(), ...next }
      setDraft(changed)
      localStorage.setItem(key, JSON.stringify(changed))
    },
    clear() {
      localStorage.removeItem(key)
      dispatchEvent(new CustomEvent(CLEARED, { detail: key }))
    },
  }
}
