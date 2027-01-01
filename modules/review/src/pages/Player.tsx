import { useEffect, useState, type RefObject } from 'react'
import { clock } from '@/film/clock'
import { FilmScreen, FullScreen, PlayButton, useFilm } from '@/film/Film'
import { latestAt, placeIn, startIn, timeOf, videoText } from '@/pages/times'
import { scenesOf, shotsOf } from '@/scenes'
import {
  goTo,
  Picture,
  ItemLinks,
  StateName,
  Swatch,
  type ItemLink,
  useFileUrl,
} from '@/pages/parts'
import { Respond } from '@/pages/Respond'
import { talkAbout, useTalking } from '@/pages/talking'
import { SceneBar } from '@/pages/SceneBar'
import { Stills } from '@/pages/Stills'
import { actText, firstTitle, STATE_ORDER, STATES } from '@/pages/words'
import { stillsOf } from '@/talk'
import type { About, Review, Scene, Shot } from '@/view'

/** What other parts of the page can ask of the player. */
export interface PlayerHandle {
  /** Plays a shot. */
  playShot(shot: Shot): void
}

/** The wide parts keep room for the name of each scene. */
const SCENE_WIDTH = 78

const Legend = ({ scenes }: { scenes: readonly Scene[] }): JSX.Element => (
  <ul aria-label="What the marks mean" className="legend">
    {STATE_ORDER.map((state) => {
      const names = scenes
        .filter((scene) => scene.state === state)
        .map(({ name }) => name)
      return names.length === 0 ? null : (
        <li key={state}>
          <Swatch state={state} />
          <span>
            <b>{STATES[state].label}:</b> {names.join(', ')}
          </span>
        </li>
      )
    })}
  </ul>
)

function SceneDetails({
  review: { acts, rounds, video },
  scene,
  items,
  hold,
}: {
  hold(scene: Scene | undefined): void
  review: Review
  items: readonly ItemLink[]
  scene: Scene
}): JSX.Element {
  const act = acts.findIndex(({ scenes }) => scenes.includes(scene))
  const place = [actText(acts[act].name, act), timeOf(scene)]
  const about: About = { type: 'scene', scene: scene.name }
  const said = talkAbout(useTalking(), about)
  const stills = video ? [] : stillsOf(rounds, scene.name)
  // Without a video there is nothing to see of a whole scene. What was said
  // about it stays
  const canRespond =
    video !== undefined || said.comments.length + said.hidden.length > 0
  return (
    <div id="scene-now" className="stack close" style={{ flex: '2 1 340px' }}>
      <div className="wrap" style={{ gap: '4px 16px', alignItems: 'baseline' }}>
        <h3>{scene.name}</h3>
        <span className="time">
          {place.filter((part) => part !== '').join(', ')}
        </span>
        <StateName state={scene.state} />
      </div>
      <p>{scene.what}</p>
      <p className="small">
        {STATES[scene.state].means}.
        {scene.finding !== undefined && ` ${scene.finding}.`}
      </p>
      {stills.length > 0 ? (
        <Stills stills={stills} />
      ) : (
        <ItemLinks
          items={items.filter(({ scenes }) => scenes.includes(scene.name))}
        />
      )}
      {canRespond && (
        <Respond
          key={scene.name}
          about={about}
          title={scene.name}
          onWriting={(writing) => hold(writing ? scene : undefined)}
        />
      )}
    </div>
  )
}

/** The video with all its scenes, and what is to be seen at each time. */
export function Player({
  review,
  handle,
  showInStoryboard,
  items,
}: {
  review: Review
  items: readonly ItemLink[]
  handle: RefObject<PlayerHandle | null> & { current: PlayerHandle | null }
  showInStoryboard(shot: Shot): void
}): JSX.Element {
  const urlOf = useFileUrl()
  const { video, title } = review
  const film = useFilm()
  const time = (video?.from ?? 0) + film.time
  /** A scene that somebody has chosen, until the video goes on. */
  const [chosen, setChosen] = useState<Scene>()
  /** The one that somebody writes about. It stays while the video goes on. */
  const [held, setHeld] = useState<Scene>()
  const scenes = scenesOf(review)
  const shots = shotsOf(review)
  const shot = latestAt(shots, time)
  const scene = held ?? chosen ?? latestAt(scenes, time)

  /** Goes to the beginning of a scene or shot, and says whether it is there. */
  function goToPart(part: Scene | Shot): boolean {
    if (!video) return false
    const start = startIn(video, part)
    return start !== undefined && film.goTo(placeIn(video, start))
  }
  useEffect(() => {
    handle.current = {
      playShot(one) {
        setChosen(undefined)
        if (goToPart(one)) film.play()
      },
    }
  })

  const { comments } = talkAbout(useTalking(), { type: 'video' })
  const marks = comments.flatMap(({ moment, version }) =>
    moment !== undefined && version === video?.version ? [moment] : []
  )
  const width = `max(100%, ${scenes.length * SCENE_WIDTH}px)`
  return (
    <section id="video" className="stop stack" tabIndex={-1}>
      <div className="wrap" style={{ gap: '6px 20px', alignItems: 'baseline' }}>
        <h2>{firstTitle(review)}</h2>
        <p>{videoText(review)}</p>
      </div>
      {video && (
        <>
          <FilmScreen
            film={film}
            src={urlOf('video.mp4')}
            poster={shots.length > 0 ? urlOf(shots[0].picture) : undefined}
            title={title}
            onPlay={() => setChosen(undefined)}
          />
          <div className="controls">
            <PlayButton film={film} />
            <div className="now">
              <b className="time">{clock(time)}</b>&ensp;{shot?.what}
            </div>
            <FullScreen film={film} className="jump" />
            {shot && (
              <button
                type="button"
                className="jump"
                onClick={() => {
                  film.pause()
                  showInStoryboard(shot)
                }}
              >
                Show in storyboard
              </button>
            )}
          </div>
        </>
      )}
      {scenes.length > 0 && (
        <div className="wide">
          <div style={{ width }}>
            <SceneBar
              review={review}
              chosen={scene}
              time={time}
              marks={marks}
              choose={(one) => {
                film.pause()
                goToPart(one)
                setChosen(one)
                setHeld(undefined)
              }}
            />
          </div>
        </div>
      )}
      {shots.length > 0 && (
        <div role="group" aria-label="Shots" className="strip">
          {shots.map((one) => (
            <button
              key={one.picture}
              type="button"
              aria-label={`Go to ${clock(one.from)}: ${one.what}`}
              aria-pressed={one === shot}
              onClick={() => {
                setChosen(undefined)
                goToPart(one)
              }}
            >
              <Picture id={one.picture} alt="" />
              <span className="time">{clock(one.from)}</span>
            </button>
          ))}
        </div>
      )}
      {scene && (
        <div className="wrap">
          <SceneDetails
            review={review}
            scene={scene}
            items={items}
            hold={setHeld}
          />
          <Legend scenes={scenes} />
        </div>
      )}
      {video && (
        <div id="whole-video" className="stack close">
          <h4>The whole video</h4>
          <Respond
            about={{ type: 'video' }}
            title="The whole video"
            isOpen
            moments={{
              now: film.hasBegun ? Math.floor(time) : undefined,
              version: video.version,
              goTo(moment) {
                setChosen(undefined)
                film.goTo(placeIn(video, moment))
                goTo('video')
              },
            }}
          />
        </div>
      )}
    </section>
  )
}
