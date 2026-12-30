/** What was written, for all parts of the page, and a way to write. */
import { createContext, useContext, useState } from 'react'
import { errorMessage } from '@videocontrol/video-core'
import { aboutKey } from '@/talk'
import type { About, Account, Comment, Kind, Sent, Talk } from '@/view'

interface Talking extends Talk {
  me: Account
  /** Tells drafts for different videos apart. */
  title: string
  send(sent: Sent): Promise<void>
}

export const TalkingContext = createContext<Talking | undefined>(undefined)

export function useTalking(): Talking {
  const talking = useContext(TalkingContext)
  if (!talking) throw new Error('This part is outside of the review')
  return talking
}

/** Sends a comment, and returns what one may read from then on. */
export async function sendComment(sent: Sent): Promise<Talk> {
  const response = await fetch('/comments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sent),
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

/** Sends, and says that it is on its way or why it did not work. */
export function useSending() {
  const { send } = useTalking()
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string>()
  return {
    ...{ sending, problem },
    /** Whether it has arrived. */
    async send(sent: Sent): Promise<boolean> {
      setSending(true)
      setProblem(undefined)
      try {
        await send(sent)
        return true
      } catch (error) {
        setProblem(`It was not sent: ${errorMessage(error)}`)
        return false
      } finally {
        setSending(false)
      }
    },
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

export const hasAnswered = (talk: Talk, me: Account, about: About): boolean =>
  talkAbout(talk, about).comments.some(({ by }) => by.id === me.id)

/** The option that somebody has chosen, null for none of them. */
export const choiceOf = (
  comments: readonly Comment[],
  me: Account
): string | null | undefined =>
  comments.find(
    ({ by, kind }) => by.id === me.id && ['choice', 'neither'].includes(kind)
  )?.option

export type Remark = Exclude<Kind, 'choice' | 'neither'>

export interface Draft {
  kind: Remark | undefined
  text: string
}
const EMPTY: Draft = { kind: undefined, text: '' }

/** What was typed about one thing. The browser keeps it until it is sent. */
export function useDraft(about: About) {
  const { title, me } = useTalking()
  const key = `draft ${JSON.stringify([title, me.id])} ${aboutKey(about)}`
  const [draft, setDraft] = useState<Draft>(() => {
    const kept = localStorage.getItem(key)
    return kept === null ? EMPTY : JSON.parse(kept)
  })
  return {
    draft,
    isBegun: draft.kind !== undefined || draft.text !== '',
    change(next: Partial<Draft>) {
      const changed = { ...draft, ...next }
      setDraft(changed)
      localStorage.setItem(key, JSON.stringify(changed))
    },
    clear() {
      setDraft(EMPTY)
      localStorage.removeItem(key)
    },
  }
}
