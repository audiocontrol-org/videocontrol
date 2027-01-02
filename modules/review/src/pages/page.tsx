/** Shows a review, as the gate describes it. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Bar } from '@/door/Bar'
import { outOfReach, useCover } from '@/door/cover'
import { mountAt } from '@/door/mount'
import { errorMessage } from '@videocontrol/video-core'
import { goesOnToGoal } from '@/door/goal'
import { Foundations } from '@/pages/Foundations'
import { Archive } from '@/pages/Archive'
import { itemsOf, pagesFor } from '@/pages/contents'
import { Menu } from '@/pages/Menu'
import { OpeningPart } from '@/pages/Openings'
import { Story } from '@/pages/Document'
import { goTo, useNarrow } from '@/pages/parts'
import { Player, type PlayerHandle } from '@/pages/Player'
import { Scrapbook } from '@/pages/Scrapbook'
import { Storyboard } from '@/pages/Storyboard'
import { WorkMap } from '@/pages/WorkMap'
import { shotId } from '@/pages/words'
import { itemId } from '@/pages/places'
import { Responses } from '@/pages/Responses'
import { PATHS, type PagePath } from '@/paths'
import { takingTurns } from '@/inTurn'
import { roundsOnPage, versionIn } from '@/talk'
import { EarlierRound, RoundPart } from '@/pages/Round'
import {
  sendComment,
  sendJudgement,
  sendPress,
  sendKeeping,
  TalkingContext,
} from '@/pages/talking'
import { videosHere, type Here } from '@/videosHere'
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

function Page({ page, shown }: { page: PagePath; shown: Shown }): JSX.Element {
  switch (page) {
    case './':
      return <ReviewPage review={shown} />
    case 'story':
      return <Story text={shown.story} />
    case 'scrapbook':
      return <Scrapbook shown={shown} />
    case 'foundations':
      return <Foundations review={shown} />
    case 'archive':
      return <Archive review={shown} />
    case 'responses':
      return shown.me.isDirector ? (
        <Responses shown={shown} />
      ) : (
        <p>Only the director sees this page.</p>
      )
  }
}

/** For the menu. The page does not wait for it. */
function useVideosHere() {
  const [here, setHere] = useState<Here>()
  const [problem, setProblem] = useState<string>()
  useEffect(() => {
    videosHere().then(setHere, (error: unknown) =>
      setProblem(errorMessage(error))
    )
  }, [])
  return { here, problem }
}

function App({ first }: { first: Shown }): JSX.Element {
  const [shown, setShown] = useState<Shown>(first)
  const page =
    PATHS.find((path) => location.pathname.endsWith(`/${path}`)) ?? './'
  const narrow = useNarrow()
  const cover = useCover()
  const { open, close } = cover
  const { here, problem } = useVideosHere()
  // The other pages have a main heading of their own
  const Title = page === './' ? 'h1' : 'div'
  useEffect(() => {
    // Beside a wide page they are there anyway
    if (!narrow && open === 'contents') close()
  }, [narrow, open, close])
  const items = useMemo(() => itemsOf(page, shown), [page, shown])
  useEffect(() => {
    document.title = shown.title
  }, [shown.title])
  useEffect(() => {
    // The browser has looked for it before it was there
    if (location.hash !== '') goTo(location.hash.slice(1))
  }, [])
  const version = versionIn(shown)
  // Or an earlier answer could come last, and what was pressed since would go
  const [inTurn] = useState(takingTurns)
  const talking = {
    ...shown,
    send: async (answer: Answer, key: string) => {
      const { edition } = shown
      const talk = await inTurn(() =>
        sendComment({ ...answer, version, edition, key })
      )
      setShown((before) => ({ ...before, ...talk }))
    },
    judge: async (key: string, passes: boolean) => {
      const talk = await inTurn(() => sendJudgement(key, passes))
      setShown((before) => ({ ...before, ...talk }))
    },
    keep: async (scrap: string, isKept: boolean) =>
      setShown(await inTurn(() => sendKeeping(scrap, isKept))),
    press: async (press: Press, mark: string) => {
      const { entry } = shown
      setShown(await inTurn(() => sendPress({ press, version, entry, mark })))
    },
  }
  return (
    <TalkingContext.Provider value={talking}>
      <Bar cover={cover} me={shown.me} videos={here?.videos} problem={problem}>
        <div className="bar-title">
          <Title className="bar-name">
            <a href="./">{shown.title}</a>
          </Title>
          <span className="bar-stage">{shown.stage}</span>
        </div>
        <button
          type="button"
          className="to-contents"
          aria-expanded={open === 'contents'}
          onClick={({ currentTarget }) =>
            cover.toggle('contents', currentTarget)
          }
        >
          Contents
        </button>
      </Bar>
      <div className="top" {...outOfReach(open !== undefined)}>
        <WorkMap review={shown} narrow={narrow} />
      </div>
      <div className="frame" {...outOfReach(open === 'menu')}>
        <Menu
          page={page}
          pages={pagesFor(shown)}
          items={items}
          isOpen={open === 'contents'}
          close={cover.close}
        />
        <main {...outOfReach(open !== undefined)}>
          <Page page={page} shown={shown} />
        </main>
      </div>
    </TalkingContext.Provider>
  )
}

/** The others may be fine, so the menu is there as soon as it is known. */
function Problem({ text }: { text: string }): JSX.Element {
  const cover = useCover()
  const { here } = useVideosHere()
  return (
    <>
      {here && <Bar cover={cover} me={here.me} videos={here.videos} />}
      <div
        className="message stack"
        role="alert"
        {...outOfReach(cover.open !== undefined)}
      >
        <h3>The review cannot be shown</h3>
        <p className="text">{text}</p>
        <p>Load the page again once it is put right.</p>
      </div>
    </>
  )
}

async function load(): Promise<Shown> {
  const response = await fetch('review.json')
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

const { root } = mountAt('review')
if (!goesOnToGoal())
  load().then(
    (shown) => root.render(<App first={shown} />),
    (error: unknown) => root.render(<Problem text={errorMessage(error)} />)
  )
