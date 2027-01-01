import { useLayoutEffect, useState } from 'react'
import { clock } from '@/film/clock'
import type { Responding } from '@/pages/responding'
import { useSending, useTalking } from '@/pages/talking'
import { LONGEST_TEXT } from '@/talk'

/** One line that grows with what is written. */
export function CommentLine({
  responding: { about, title, thumb, line, drafting, moments },
  onWriting,
}: {
  responding: Responding
  /** Called when somebody begins and ends to write. */
  onWriting?(writing: boolean): void
}): JSX.Element {
  const { isLoggedIn } = useTalking().me
  const { draft, change, clear } = drafting
  const { sending, problem, send } = useSending()
  const [isIn, setIn] = useState(false)
  // It stays, so that nothing below it moves away from a tap
  const [wasIn, setWasIn] = useState(false)
  const { text } = draft
  const now = moments?.now
  /** Where the video was when somebody began to write. */
  const moment = draft.moment === undefined ? now : draft.moment
  const isEmpty = text.trim() === ''
  useLayoutEffect(() => {
    const area = line.current
    if (!area) return
    area.style.height = 'auto'
    const border = area.offsetHeight - area.clientHeight
    area.style.height = `${area.scrollHeight + border}px`
  }, [line, text])

  async function submit(): Promise<void> {
    if (isEmpty || sending) return
    const answer = { about, kind: 'text', option: null, text } as const
    const timed = { ...answer, moment: moment ?? undefined }
    if (!(await send(timed, draft.key))) return
    clear()
    // Whoever is still in it may write more
    if (!isIn) onWriting?.(false)
  }
  return (
    <form
      className={`line ${moment === undefined ? '' : 'line-timed'}`}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div>
        <textarea
          ref={line}
          rows={1}
          maxLength={LONGEST_TEXT}
          aria-label={`Comment: ${title}`}
          placeholder={
            thumb === 'dislike' ? 'What would you change?' : 'Add a comment…'
          }
          value={text}
          onChange={({ target }) =>
            change({
              text: target.value,
              // It goes on with the video while nothing is written
              moment:
                target.value === '' && moment !== null ? undefined : moment,
            })
          }
          onFocus={() => {
            setIn(true)
            setWasIn(true)
            onWriting?.(true)
          }}
          onBlur={() => {
            setIn(false)
            if (isEmpty) onWriting?.(false)
          }}
          onKeyDown={(event) => {
            const { key, shiftKey, nativeEvent } = event
            if (key !== 'Enter' || shiftKey || nativeEvent.isComposing) return
            event.preventDefault()
            void submit()
          }}
        />
        {moment !== undefined && (
          <button
            type="button"
            className="solid time"
            aria-pressed={moment !== null}
            onClick={() => change({ moment: moment === null ? now : null })}
          >
            {moment === null ? 'No time' : `At ${clock(moment)}`}
          </button>
        )}
        {!isEmpty && (
          <button type="submit" className="solid dark" disabled={sending}>
            {problem === undefined ? 'Send' : 'Send again'}
          </button>
        )}
      </div>
      {problem !== undefined && (
        <p role="alert">{problem}. Your words are still here.</p>
      )}
      {isLoggedIn && (wasIn || !isEmpty) && (
        <p className="small">
          An AI model from Anthropic reads comments first, to keep out what is
          not about the video.
        </p>
      )}
    </form>
  )
}
