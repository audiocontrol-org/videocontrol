/** What the thumbs, the line and the comments about one thing share. */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { talkAbout, useDraft, useSending, useTalking } from '@/pages/talking'
import { thumbsOf, type Thumb } from '@/thumbs'
import type { About, Comment } from '@/view'

/** What words about a video can name, and a way to get there. */
export interface Moments {
  /** Where the video is. Undefined until somebody has begun to watch. */
  now: number | undefined
  version: string
  goTo(moment: number): void
}

export interface Responding {
  about: About
  /** What it is about, for those who do not see the page. */
  title: string
  mayWrite: boolean
  comments: readonly Comment[]
  /** Who has answered, as long as it is not shown what. */
  hidden: readonly string[]
  people: ReturnType<typeof thumbsOf>
  /** Also while it is on its way. */
  thumb: Thumb | undefined
  press(thumb: Thumb): void
  sending: boolean
  problem: string | undefined
  line: RefObject<HTMLTextAreaElement>
  drafting: ReturnType<typeof useDraft>
  isOpen: boolean
  moments: Moments | undefined
  /** Opens the line and goes into it. */
  write(): void
}

export function useResponding(
  about: About,
  title: string,
  {
    isOver = false,
    isOpen: isOpenAtFirst = true,
    moments,
  }: { isOver?: boolean; isOpen?: boolean; moments?: Moments } = {}
): Responding {
  const talking = useTalking()
  const { me } = talking
  const { comments, hidden } = talkAbout(talking, about)
  const people = thumbsOf(comments)
  const own = (['like', 'dislike'] as const).find((thumb) =>
    people[thumb].some(({ id }) => id === me.id)
  )
  const { sending, problem, send } = useSending()
  const [pressed, setPressed] = useState<Thumb | 'taken back'>()
  const drafting = useDraft(about)
  const line = useRef<HTMLTextAreaElement>(null)
  const [isOpen, setOpen] = useState(isOpenAtFirst)
  const [isAsked, setAsked] = useState(false)
  // It is there only after it was opened
  useEffect(() => {
    if (!isAsked) return
    line.current?.focus()
    setAsked(false)
  }, [isAsked])

  function write(): void {
    setOpen(true)
    // At once, because a phone shows its keyboard only then
    if (line.current) line.current.focus()
    else setAsked(true)
  }
  function press(thumb: Thumb): void {
    const kind = thumb === own ? 'taken back' : thumb
    setPressed(kind)
    void send({ about, kind, option: null, text: '' }).then(() =>
      setPressed(undefined)
    )
    if (kind === 'dislike') write()
  }
  const shown = pressed ?? own
  return {
    ...{
      about,
      title,
      moments,
      comments,
      hidden,
      people,
      press,
      sending,
      problem,
    },
    // What was begun is not hidden
    ...{ line, drafting, isOpen: isOpen || drafting.isBegun, write },
    mayWrite: me.mayWrite && !isOver,
    thumb: shown === 'taken back' ? undefined : shown,
  }
}
