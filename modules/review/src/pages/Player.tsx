import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  clock,
  latestAt,
  placeIn,
  startIn,
  timeOf,
  videoText,
} from '@/pages/times'
import { scenesOf, shotsOf } from '@/scenes'
import {
  Picture,
  ItemLinks,
  StateName,
  Swatch,
  type ItemLink,
  useFileUrl,
} from '@/pages/parts'
import { Respond } from '@/pages/Respond'
import { SceneBar } from '@/pages/SceneBar'
import { actText, STATE_ORDER, STATES } from '@/pages/words'
import type { Review, Scene, Shot } from '@/view'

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
  review: { acts },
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
  const about = [actText(acts[act].name, act), timeOf(scene)]
  return (
    <div id="scene-now" className="stack close" style={{ flex: '2 1 340px' }}>
      <div className="wrap" style={{ gap: '4px 16px', alignItems: 'baseline' }}>
        <h3>{scene.name}</h3>
        <span className="time">
          {about.filter((part) => part !== '').join(', ')}
        </span>
        <StateName state={scene.state} />
      </div>
      <p>{scene.what}</p>
      <p className="small">
        {STATES[scene.state].means}.
        {scene.finding !== undefined && ` ${scene.finding}.`}
      </p>
      <ItemLinks
        items={items.filter(({ scenes }) => scenes.includes(scene.name))}
      />
      <Respond
        key={scene.name}
        about={{ type: 'scene', scene: scene.name }}
        title={scene.name}
        label={`Respond to ${scene.name}`}
        onWriting={(writing) => hold(writing ? scene : undefined)}
      />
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
  const player = useRef<HTMLVideoElement>(null)
  const [time, setTime] = useState(video?.from ?? 0)
  const [playing, setPlaying] = useState(false)
  const [begun, setBegun] = useState(false)
  /** A scene that somebody has chosen, until the video goes on. */
  const [chosen, setChosen] = useState<Scene>()
  /** The one that somebody writes about. It stays while the video goes on. */
  const [held, setHeld] = useState<Scene>()
  const [problem, setProblem] = useState<string>()
  const scenes = scenesOf(review)
  const shots = shotsOf(review)
  const shot = latestAt(shots, time)
  const scene = held ?? chosen ?? latestAt(scenes, time)

  /** Goes to the beginning of a scene or shot, and says whether it is there. */
  function goToPart(part: Scene | Shot): boolean {
    if (!video || !player.current) return false
    const start = startIn(video, part)
    if (start === undefined) return false
    player.current.currentTime = placeIn(video, start)
    setBegun(true)
    setTime(start)
    return true
  }
  function play(): void {
    player.current
      ?.play()
      .catch((error: unknown) => setProblem(`It does not play: ${error}`))
  }
  useEffect(() => {
    handle.current = {
      playShot(one) {
        setChosen(undefined)
        if (goToPart(one)) play()
      },
    }
  })

  const width = `max(100%, ${scenes.length * SCENE_WIDTH}px)`
  return (
    <section id="video" className="stop stack" tabIndex={-1}>
      <div className="wrap" style={{ gap: '6px 20px', alignItems: 'baseline' }}>
        <h2>The video</h2>
        <p>{videoText(review)}</p>
      </div>
      {video && (
        <>
          <div className="screen">
            <video
              ref={player}
              src={urlOf('video.mp4')}
              aria-label={title}
              preload="auto"
              playsInline
              onClick={() => (playing ? player.current?.pause() : play())}
              onPlay={() => {
                setPlaying(true)
                setBegun(true)
                setChosen(undefined)
              }}
              onPause={() => setPlaying(false)}
              onTimeUpdate={({ currentTarget }) =>
                setTime(video.from + currentTarget.currentTime)
              }
              onError={({ currentTarget }) =>
                setProblem(
                  `The video cannot be shown: ${currentTarget.error?.message}`
                )
              }
            />
            {!begun && (
              <button type="button" className="play" onClick={play}>
                <svg
                  aria-hidden="true"
                  width="26"
                  height="29"
                  viewBox="0 0 34 38"
                >
                  <path d="M4 3L32 19L4 35Z" fill="currentColor" />
                </svg>
                Play the video
              </button>
            )}
          </div>
          {problem !== undefined && <p role="alert">{problem}</p>}
          <div className="controls">
            <button
              type="button"
              className="solid dark"
              onClick={() => (playing ? player.current?.pause() : play())}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <div className="now">
              <b className="time">{clock(time)}</b>&ensp;{shot?.what}
            </div>
            <button
              type="button"
              className="jump"
              onClick={() => void player.current?.requestFullscreen()}
            >
              Full screen
            </button>
            {shot && (
              <button
                type="button"
                className="jump"
                onClick={() => {
                  player.current?.pause()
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
              choose={(one) => {
                player.current?.pause()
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
        <div className="stack close">
          <h4>The whole video</h4>
          <Respond
            about={{ type: 'video' }}
            title="The whole video"
            label="Respond"
          />
        </div>
      )}
    </section>
  )
}
