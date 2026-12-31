import { decideLabel } from '@/labels'
import { Binding } from '@/pages/Binding'
import { SeenThing } from '@/pages/Thing'
import { choiceOf, talkAbout, useSending, useTalking } from '@/pages/talking'
import { dayText, listText } from '@/pages/words'
import { pressedFor } from '@/talk'
import type { About, Comment, Item } from '@/view'

/** Such as "Sam and Mika chose this.", for the director. */
const whoChose = (
  comments: readonly Comment[],
  option: string | null
): string => {
  const names = comments
    .filter(
      ({ kind, option: chosen, by }) =>
        !by.isDirector &&
        (option === null ? kind === 'neither' : chosen === option)
    )
    .map(({ by }) => by.name)
  return names.length === 0
    ? ''
    : `${listText(names)} chose ${option === null ? 'none of them' : 'this'}.`
}

/** Pictures of which one can be chosen, or none, as long as that is open. */
export function Options({
  item,
  about,
  isOver,
}: {
  item: Item
  about: About
  /** Whether nobody answers here any more. */
  isOver: boolean
}): JSX.Element {
  const { name, options, decision } = item
  const talking = useTalking()
  const { me } = talking
  const { sending, problem, send } = useSending()
  const { comments } = talkAbout(talking, about)
  const decided = decision?.decided
  const directors = comments.find(
    ({ by, kind }) => by.isDirector && (kind === 'choice' || kind === 'neither')
  )?.option
  const own = isOver ? directors : choiceOf(comments, me)
  const made = pressedFor(talking.pressed, item)
  const isMade = made !== undefined && made.state !== 'not possible'
  const choice = decided
    ? decided.what
    : isMade && made.press.type === 'decide'
      ? made.press.option
      : own
  /** Others only answer, also where the director decides. */
  const binds = decision !== undefined && me.isDirector
  const isOpen = !isOver && !decided && (!binds || decision.opens !== undefined)
  const none = options.length === 2 ? 'Neither of them' : 'None of them'

  function choose(option: string | null): void {
    const kind = option === null ? 'neither' : 'choice'
    if (option !== choice) void send({ about, kind, option, text: '' })
  }
  const button = (option: string | null, label: string) => (
    <button
      type="button"
      className="solid"
      aria-pressed={option === choice}
      disabled={!me.mayWrite || sending}
      onClick={() => choose(option)}
    >
      {label}
    </button>
  )
  function buttonFor(option: string): JSX.Element {
    if (!isOpen) return <b>{option}</b>
    if (!binds) return button(option, option)
    return (
      <Binding
        label={decideLabel(option)}
        press={{ type: 'decide', proposal: decision.proposal, option }}
        mark={decision.mark}
        opens={decision.opens ?? ''}
      />
    )
  }
  function status(): string {
    if (decided) {
      return `Decided on ${dayText(decided.at)}: ${decided.what}`
    }
    // The button that was pressed says what became of it
    if (isOver || made) return ''
    if (!isOpen)
      return 'This cannot be decided here now. The agent can tell you why.'
    if (binds) {
      return choice === null
        ? 'The agent proposes something else.'
        : 'Nothing is drawn until you decide.'
    }
    return choice === undefined
      ? ''
      : 'Your answer is in, and you can change it.'
  }
  return (
    <div role="group" aria-label={`Choices: ${name}`} className="stack">
      <div className="options">
        {options.map((option) => (
          <div key={option.name} className="stack close">
            <SeenThing seen={option} isChosen={option.name === choice} />
            {binds && whoChose(comments, option.name) !== '' && (
              <span>{whoChose(comments, option.name)}</span>
            )}
            {buttonFor(option.name)}
          </div>
        ))}
      </div>
      {binds && whoChose(comments, null) !== '' && (
        <p>{whoChose(comments, null)}</p>
      )}
      <div className="controls">
        {isOpen && !made && button(null, none)}
        <span role="status">{status()}</span>
      </div>
      {options.some((option) => 'scrap' in option) && (
        <p className="small">
          They are in the <a href="scrapbook">scrapbook</a> as well.
        </p>
      )}
      {problem !== undefined && <p role="alert">{problem}</p>}
    </div>
  )
}
