import { useEffect, useLayoutEffect, useState } from 'react'
import { clock } from '@/film/clock'
import { momentOf, type Responding } from '@/pages/responding'
import { useSending, useTalking, type Draft } from '@/pages/talking'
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
  const moment = momentOf(draft, moments)
  const keep = (next: Partial<Draft>) =>
    change({ version: moments?.version, ...next })
  const isEmpty = text.trim() === ''
  const isWriting = wasIn && (isIn || !isEmpty)
  useEffect(() => onWriting?.(isWriting), [isWriting])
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
    if (await send(timed, draft.key)) clear()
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
          // What is typed meanwhile would be neither sent nor kept
          readOnly={sending}
          onChange={({ target }) => keep({ text: target.value, moment })}
          onFocus={() => {
            setIn(true)
            setWasIn(true)
          }}
          onBlur={() => setIn(false)}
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
            className={`solid time ${moment === null ? '' : 'dark'}`}
            disabled={sending}
            onClick={() =>
              keep({ moment: moment === null ? moments?.now : null })
            }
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
