/** Shows a review, as the gate describes it. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { errorMessage } from '@videocontrol/video-core'
import { takeFromAddress } from '@/door/goal'
import { Foundations } from '@/pages/Foundations'
import { Archive } from '@/pages/Archive'
import { itemsOf, pagesFor, type PagePath } from '@/pages/contents'
import { Menu } from '@/pages/Menu'
import { OpeningPart } from '@/pages/Openings'
import { goTo, useNarrow } from '@/pages/parts'
import { Player, type PlayerHandle } from '@/pages/Player'
import { Storyboard } from '@/pages/Storyboard'
import { WorkMap } from '@/pages/WorkMap'
import { shotId } from '@/pages/words'
import { itemId } from '@/pages/places'
import { Responses } from '@/pages/Responses'
import { roundsOnPage } from '@/talk'
import { EarlierRound, RoundPart } from '@/pages/Round'
import {
  sendComment,
  sendJudgement,
  sendPress,
  TalkingContext,
} from '@/pages/talking'
import type { Answer, Press, Review, Shot, Shown } from '@/view'

function ReviewPage({ review }: { review: Review }): JSX.Element {
  const player = useRef<PlayerHandle | null>(null)
  const [found, setFound] = useState<Shot>()
  const [newest, ...earlier] = roundsOnPage(review.rounds)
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
        <OpeningPart
          key={opening.entry}
          opening={opening}
          lockable={review.lockable}
        />
      ))}
      {newest && <RoundPart review={review} round={newest} watch={watch} />}
      <Storyboard review={review} found={found} items={items} watch={watch} />
      {earlier.map((round) => (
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

const PATHS: readonly PagePath[] = ['/foundations', '/archive', '/responses']

function Page({ page, shown }: { page: PagePath; shown: Shown }): JSX.Element {
  switch (page) {
    case '/':
      return <ReviewPage review={shown} />
    case '/foundations':
      return <Foundations review={shown} />
    case '/archive':
      return <Archive review={shown} />
    case '/responses':
      return shown.me.isDirector ? (
        <Responses shown={shown} />
      ) : (
        <p>Only the director sees this page.</p>
      )
  }
}

function App({ first }: { first: Shown }): JSX.Element {
  const [shown, setShown] = useState<Shown>(first)
  const page = PATHS.find((path) => path === location.pathname) ?? '/'
  const narrow = useNarrow()
  const items = useMemo(() => itemsOf(page, shown), [page, shown])
  useEffect(() => {
    document.title = shown.title
  }, [shown.title])
  useEffect(() => {
    // The browser has looked for it before it was there
    if (location.hash !== '') goTo(location.hash.slice(1))
  }, [])
  const version = shown.video?.version ?? null
  const talking = {
    ...shown,
    send: async (answer: Answer, key: string) => {
      const { edition } = shown
      const talk = await sendComment({ ...answer, version, edition, key })
      setShown((before) => ({ ...before, ...talk }))
    },
    judge: async (key: string, passes: boolean) => {
      const talk = await sendJudgement(key, passes)
      setShown((before) => ({ ...before, ...talk }))
    },
    press: async (press: Press, mark: string) => {
      const { entry } = shown
      setShown(await sendPress({ press, version, entry, mark }))
    },
  }
  return (
    <TalkingContext.Provider value={talking}>
      <div className="top">
        <WorkMap review={shown} narrow={narrow} />
      </div>
      <div className="frame">
        <Menu
          review={shown}
          page={page}
          pages={pagesFor(shown)}
          items={items}
        />
        <main>
          <Page page={page} shown={shown} />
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

// Somebody who was in already has logged in once more, in another window
takeFromAddress()
const place = document.getElementById('review')
if (!place) throw new Error('The page has no place for the review')
const root = createRoot(place)
load().then(
  (shown) => root.render(<App first={shown} />),
  (error: unknown) => root.render(<Problem text={errorMessage(error)} />)
)
