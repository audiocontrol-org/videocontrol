/** Shows a review, as the gate describes it. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { errorMessage } from '@videocontrol/video-core'
import { Foundations } from '@/pages/Foundations'
import { Menu, type MenuItem, type PagePath } from '@/pages/Menu'
import {
  openingCount,
  openingId,
  OpeningPart,
  openingTitle,
} from '@/pages/Openings'
import { goTo, useNarrow } from '@/pages/parts'
import { Player, type PlayerHandle } from '@/pages/Player'
import { Storyboard } from '@/pages/Storyboard'
import { WorkMap } from '@/pages/WorkMap'
import { shotId } from '@/pages/words'
import { hasWritten } from '@/talk'
import {
  aboutItem,
  EarlierRound,
  itemId,
  roundId,
  RoundPart,
} from '@/pages/Round'
import { sendComment, TalkingContext } from '@/pages/talking'
import type { Review, Round, Answer, Shot, Shown, Talk } from '@/view'

const FOUNDATIONS: readonly MenuItem[] = [
  { id: 'locked', label: 'What is locked' },
  { id: 'scenes', label: 'Acts and scenes' },
  { id: 'documents', label: 'Documents' },
  { id: 'assets', label: 'Assets' },
  { id: 'designs', label: 'Every design we looked at' },
]

/** A round and its items, and which of them one has answered. */
function roundItems(round: Round, shown: Shown): MenuItem[] {
  const { me } = shown
  const items = round.items.map((item) => ({
    ...{ id: itemId(round, item), label: item.name, isInner: true },
    note: hasWritten(shown.comments, me, aboutItem(round, item))
      ? 'Answered'
      : undefined,
  }))
  const answered = items.filter(({ note }) => note !== undefined).length
  const count = `${answered} of ${items.length} answered`
  return [
    {
      ...{ id: roundId(round), label: `Round ${round.number}` },
      note: me.mayWrite ? count : undefined,
    },
    ...items,
  ]
}

/** The newest first. */
const earlierRounds = ({ rounds }: Review): readonly Round[] =>
  rounds.slice(0, -1).reverse()

const itemsOf = (shown: Shown): MenuItem[] => [
  { id: 'video', label: 'The video' },
  ...shown.openings.map((opening) => ({
    id: openingId(opening),
    label: openingTitle(opening),
    note: openingCount(opening),
  })),
  ...shown.rounds.slice(-1).flatMap((round) => roundItems(round, shown)),
  { id: 'storyboard', label: 'Storyboard' },
  ...earlierRounds(shown).map((round) => ({
    ...{ id: roundId(round), label: `Round ${round.number}` },
    note: 'Earlier',
  })),
]

function ReviewPage({ review }: { review: Review }): JSX.Element {
  const player = useRef<PlayerHandle | null>(null)
  const [found, setFound] = useState<Shot>()
  const newest = review.rounds.at(-1)
  const items = (newest?.items ?? []).flatMap((item) =>
    newest ? [{ ...item, id: itemId(newest, item) }] : []
  )
  const watch = (shot: Shot) => {
    goTo('video')
    player.current?.playShot(shot)
  }
  return (
    <>
      <Player
        review={review}
        items={items}
        handle={player}
        showInStoryboard={(shot) => {
          setFound(shot)
          goTo(shotId(shot.picture))
        }}
      />
      {review.openings.map((opening) => (
        <OpeningPart key={opening.entry} opening={opening} />
      ))}
      {newest && <RoundPart review={review} round={newest} watch={watch} />}
      <Storyboard review={review} found={found} items={items} watch={watch} />
      {earlierRounds(review).map((round) => (
        <EarlierRound
          key={round.number}
          review={review}
          round={round}
          watch={watch}
        />
      ))}
    </>
  )
}

function App({ first }: { first: Shown }): JSX.Element {
  const [talk, setTalk] = useState<Talk>(first)
  const shown = useMemo(() => ({ ...first, ...talk }), [first, talk])
  const review: Review = first
  const page: PagePath =
    location.pathname === '/foundations' ? '/foundations' : '/'
  const narrow = useNarrow()
  const items = useMemo(
    () => (page === '/' ? itemsOf(shown) : FOUNDATIONS),
    [page, shown]
  )
  useEffect(() => {
    document.title = review.title
    // The browser has looked for it before it was there
    if (location.hash !== '') goTo(location.hash.slice(1))
  }, [review])
  const talking = {
    ...shown,
    send: async (answer: Answer) => {
      const version = review.video?.version ?? null
      setTalk(await sendComment({ ...answer, version }))
    },
  }
  return (
    <TalkingContext.Provider value={talking}>
      <div className="top">
        <WorkMap review={review} narrow={narrow} />
      </div>
      <div className="frame">
        <Menu review={review} page={page} items={items} />
        <main>
          {page === '/' ? (
            <ReviewPage review={review} />
          ) : (
            <Foundations review={review} />
          )}
        </main>
      </div>
    </TalkingContext.Provider>
  )
}

const Problem = ({ text }: { text: string }): JSX.Element => (
  <div className="message stack" role="alert">
    <h3>The review cannot be shown</h3>
    <p className="text">{text}</p>
    <p>Load the page again once it is put right.</p>
  </div>
)

async function load(): Promise<Shown> {
  const response = await fetch('/review.json')
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

const place = document.getElementById('review')
if (!place) throw new Error('The page has no place for the review')
const root = createRoot(place)
load().then(
  (shown) => root.render(<App first={shown} />),
  (error: unknown) => root.render(<Problem text={errorMessage(error)} />)
)
