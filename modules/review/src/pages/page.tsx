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
import type { Review, Shot } from '@/view'

const FOUNDATIONS: readonly MenuItem[] = [
  { id: 'locked', label: 'What is locked' },
  { id: 'scenes', label: 'Acts and scenes' },
  { id: 'documents', label: 'Documents' },
  { id: 'assets', label: 'Assets' },
  { id: 'designs', label: 'Every design we looked at' },
]

const itemsOf = ({ openings }: Review): MenuItem[] => [
  { id: 'video', label: 'The video' },
  ...openings.map((opening) => ({
    id: openingId(opening),
    label: openingTitle(opening),
    note: openingCount(opening),
  })),
  { id: 'storyboard', label: 'Storyboard' },
]

function ReviewPage({ review }: { review: Review }): JSX.Element {
  const player = useRef<PlayerHandle | null>(null)
  const [found, setFound] = useState<Shot>()
  return (
    <>
      <Player
        review={review}
        handle={player}
        showInStoryboard={(shot) => {
          setFound(shot)
          goTo(shotId(shot.picture))
        }}
      />
      {review.openings.map((opening) => (
        <OpeningPart key={opening.entry} opening={opening} />
      ))}
      <Storyboard
        review={review}
        found={found}
        watch={(shot) => {
          goTo('video')
          player.current?.playFrom(shot.from)
        }}
      />
    </>
  )
}

function App({ review }: { review: Review }): JSX.Element {
  const page: PagePath =
    location.pathname === '/foundations' ? '/foundations' : '/'
  const narrow = useNarrow()
  const items = useMemo(
    () => (page === '/' ? itemsOf(review) : FOUNDATIONS),
    [page, review]
  )
  useEffect(() => {
    document.title = review.title
    // The browser has looked for it before it was there
    if (location.hash !== '') goTo(location.hash.slice(1))
  }, [review])
  return (
    <>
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
    </>
  )
}

const Problem = ({ text }: { text: string }): JSX.Element => (
  <div className="message stack" role="alert">
    <h3>The review cannot be shown</h3>
    <p className="text">{text}</p>
    <p>Load the page again once it is put right.</p>
  </div>
)

async function load(): Promise<Review> {
  const response = await fetch('/review.json')
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

const place = document.getElementById('review')
if (!place) throw new Error('The page has no place for the review')
const root = createRoot(place)
load().then(
  (review) => root.render(<App review={review} />),
  (error: unknown) => root.render(<Problem text={errorMessage(error)} />)
)
