import { useLayoutEffect, useState } from 'react'
import type { Responding } from '@/pages/responding'
import { useSending, useTalking } from '@/pages/talking'
import { LONGEST_TEXT } from '@/talk'

/** One line that grows with what is written. */
export function CommentLine({
  responding: { about, title, thumb, line, drafting },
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
  const { text } = draft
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
    if (!(await send(answer, draft.key))) return
    clear()
    // Whoever is still in it may write more
    if (!isIn) onWriting?.(false)
  }
  return (
    <form
      className="line"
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
          onChange={({ target }) => change({ text: target.value })}
          onFocus={() => {
            setIn(true)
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
        {!isEmpty && (
          <button type="submit" className="solid dark" disabled={sending}>
            {problem === undefined ? 'Send' : 'Send again'}
          </button>
        )}
      </div>
      {problem !== undefined && (
        <p role="alert">{problem}. Your words are still here.</p>
      )}
      {isLoggedIn && (isIn || !isEmpty) && (
        <p className="small">
          An AI model from Anthropic reads comments first, to keep out what is
          not about the video.
        </p>
      )}
    </form>
  )
}
