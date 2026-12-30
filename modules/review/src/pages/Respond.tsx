import { useState } from 'react'
import {
  talkAbout,
  useDraft,
  useSending,
  useTalking,
  writerOf,
} from '@/pages/talking'
import { KINDS, listText, saidText } from '@/pages/words'
import { LONGEST_TEXT, REMARKS } from '@/talk'
import type { About, Account, Comment } from '@/view'

export const Said = ({
  comment,
  me,
}: {
  comment: Comment
  me: Account
}): JSX.Element => (
  <div className="text">
    <b>{writerOf(comment, me)}</b> {saidText(comment)}
    {comment.text !== '' && comment.kind !== 'text' && <br />}
    {comment.text !== '' && `“${comment.text}”`}
  </div>
)

function Form({
  title,
  about,
  drafting: { draft, change, clear },
  close,
}: {
  title: string
  about: About
  drafting: ReturnType<typeof useDraft>
  close(): void
}): JSX.Element {
  const { sending, problem, send } = useSending()
  const { text } = draft
  // Words are enough, and so is one of the buttons
  const kind = draft.kind ?? (text.trim() === '' ? undefined : 'text')
  async function submit(): Promise<void> {
    if (kind && (await send({ about, kind, option: null, text }))) {
      clear()
      close()
    }
  }
  return (
    <form
      className="form"
      aria-label={title}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <b>{title}</b>
      <div role="group" aria-label="What kind of response" className="kinds">
        {REMARKS.map((one) => (
          <button
            key={one}
            type="button"
            className="solid"
            aria-pressed={one === kind}
            onClick={() => change({ kind: one === kind ? undefined : one })}
          >
            {KINDS[one]}
          </button>
        ))}
      </div>
      <label>
        In your own words, if you like
        <textarea
          rows={3}
          maxLength={LONGEST_TEXT}
          value={text}
          onChange={({ target }) => change({ text: target.value })}
        />
      </label>
      {problem !== undefined && <p role="alert">{problem}</p>}
      <div className="controls">
        <button
          type="submit"
          className="solid dark"
          disabled={!kind || sending}
        >
          Send
        </button>
        <button type="button" className="solid" onClick={close}>
          Close
        </button>
        {!kind && (
          <span className="small">Choose one of these, or write something</span>
        )}
      </div>
    </form>
  )
}

/** What was written about one thing, and a form that is closed at first. */
export function Respond({
  about,
  title,
  label = 'Respond',
  isOver = false,
  onWriting,
}: {
  about: About
  /** What it is about, for the form. */
  title: string
  label?: string
  /** Whether nobody writes here any more. What was said is folded away. */
  isOver?: boolean
  /** Called when the form opens and closes. */
  onWriting?(writing: boolean): void
}): JSX.Element | null {
  const talking = useTalking()
  const { me } = talking
  const [writing, setWriting] = useState(false)
  const drafting = useDraft(about)
  const write = (now: boolean) => {
    setWriting(now)
    onWriting?.(now)
  }
  const { comments, hidden } = talkAbout(talking, about)
  const name = comments.length > 0 ? 'Add to this' : label
  const mayWrite = me.mayWrite && !isOver
  if (!mayWrite && comments.length + hidden.length === 0) return null
  return (
    <div className="stack respond">
      {comments.length > 0 && (
        <details open={!isOver} className="comments">
          <summary>
            {isOver
              ? 'What people said'
              : comments.length === 1
                ? '1 comment'
                : `${comments.length} comments`}
          </summary>
          <div className="stack">
            {comments.map((comment) => (
              <Said key={comment.id} comment={comment} me={me} />
            ))}
          </div>
        </details>
      )}
      {writing ? (
        <Form
          title={title}
          about={about}
          drafting={drafting}
          close={() => write(false)}
        />
      ) : (
        <div className="controls">
          {mayWrite && (
            <button
              type="button"
              className="solid"
              aria-label={`${name}: ${title}`}
              onClick={() => write(true)}
            >
              {name}
            </button>
          )}
          {mayWrite && drafting.isBegun && (
            <span className="small">Not sent yet</span>
          )}
          {hidden.length > 0 && (
            <span className="small">
              {listText(hidden)} {hidden.length === 1 ? 'has' : 'have'}{' '}
              answered.
              {me.mayWrite && ' You see it after your own answer.'}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
