/**
 * A video and what is needed to play it, for the review and for friends. So it
 * must not know anything of the review.
 */
import { useRef, useState, type RefObject } from 'react'

export interface Film {
  readonly player: RefObject<HTMLVideoElement>
  /** In seconds of the file. */
  readonly time: number
  /** Undefined until the browser knows it. */
  readonly length: number | undefined
  readonly isPlaying: boolean
  readonly hasBegun: boolean
  readonly problem: string | undefined
  play(): void
  pause(): void
  /** False if there is no player yet. */
  goTo(time: number): boolean
}

type Known = Pick<
  Film,
  'time' | 'length' | 'isPlaying' | 'hasBegun' | 'problem'
>

interface Player extends Film {
  learn(known: Partial<Known>): void
}

export function useFilm(): Player {
  const player = useRef<HTMLVideoElement>(null)
  const [known, setKnown] = useState<Known>({
    ...{ time: 0, length: undefined, problem: undefined },
    ...{ isPlaying: false, hasBegun: false },
  })
  const learn = (more: Partial<Known>) =>
    setKnown((before) => ({ ...before, ...more }))
  return {
    ...{ ...known, player, learn },
    play() {
      player.current
        ?.play()
        .catch((error: unknown) =>
          learn({ problem: `It does not play: ${error}` })
        )
    },
    pause: () => player.current?.pause(),
    goTo(time) {
      if (!player.current) return false
      player.current.currentTime = time
      learn({ time, hasBegun: true })
      return true
    },
  }
}

const toggle = ({ isPlaying, play, pause }: Film): void =>
  isPlaying ? pause() : play()

export function FilmScreen({
  film,
  src,
  poster,
  title,
  onPlay,
}: {
  film: Player
  src: string
  /** A picture to show until it plays: a video often begins with an empty one. */
  poster: string | undefined
  title: string
  onPlay?: () => void
}): JSX.Element {
  const { player, learn, hasBegun, problem } = film
  return (
    <>
      <div className="screen">
        <video
          ref={player}
          src={src}
          poster={poster}
          aria-label={title}
          preload="auto"
          playsInline
          onClick={() => toggle(film)}
          onLoadedMetadata={({ currentTarget }) =>
            learn({ length: currentTarget.duration })
          }
          onPlay={() => {
            learn({ isPlaying: true, hasBegun: true })
            onPlay?.()
          }}
          onPause={() => learn({ isPlaying: false })}
          onTimeUpdate={({ currentTarget }) =>
            learn({ time: currentTarget.currentTime })
          }
          onError={({ currentTarget }) =>
            learn({
              problem: `The video cannot be shown: ${currentTarget.error?.message}`,
            })
          }
        />
        {!hasBegun && (
          <button type="button" className="play" onClick={film.play}>
            <svg aria-hidden="true" width="26" height="29" viewBox="0 0 34 38">
              <path d="M4 3L32 19L4 35Z" fill="currentColor" />
            </svg>
            Play the video
          </button>
        )}
      </div>
      {problem !== undefined && <p role="alert">{problem}</p>}
    </>
  )
}

export const PlayButton = ({ film }: { film: Film }): JSX.Element => (
  <button type="button" className="solid dark" onClick={() => toggle(film)}>
    {film.isPlaying ? 'Pause' : 'Play'}
  </button>
)

declare global {
  interface HTMLVideoElement {
    /** Only on Apple's devices. */
    webkitEnterFullscreen?(): void
  }
}

/** An iPhone cannot do it with a page, but with a video it can. */
function fillScreen(video: HTMLVideoElement): void {
  if (document.fullscreenEnabled) void video.requestFullscreen()
  else video.webkitEnterFullscreen?.()
}

/** Not there where the browser cannot do it. */
export const FullScreen = ({
  film: { player },
  className,
}: {
  film: Film
  className: string
}): JSX.Element | null =>
  document.fullscreenEnabled ||
  'webkitEnterFullscreen' in HTMLVideoElement.prototype ? (
    <button
      type="button"
      className={className}
      onClick={() => player.current && fillScreen(player.current)}
    >
      Full screen
    </button>
  ) : null
