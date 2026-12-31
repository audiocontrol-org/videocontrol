/**
 * A video or a sound and what is needed to play it, for the review and for
 * friends. So it must not know anything of the review.
 */
import {
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react'
import { clock } from '@/film/clock'

export interface Film<Media extends HTMLMediaElement = HTMLVideoElement> {
  readonly player: RefObject<Media>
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

export interface Player<
  Media extends HTMLMediaElement = HTMLVideoElement,
> extends Film<Media> {
  learn(known: Partial<Known>): void
}

export function useFilm<
  Media extends HTMLMediaElement = HTMLVideoElement,
>(): Player<Media> {
  const player = useRef<Media>(null)
  const [known, setKnown] = useState<Known>({
    ...{ time: 0, length: undefined, problem: undefined },
    ...{ isPlaying: false, hasBegun: false },
  })
  const learn = (more: Partial<Known>) =>
    setKnown((before) => ({ ...before, ...more }))
  return {
    ...{ ...known, player, learn },
    play() {
      player.current?.play().catch((error: unknown) => {
        // It was stopped before it had begun, which is no problem
        if (error instanceof DOMException && error.name === 'AbortError') return
        learn({ problem: `It does not play: ${error}` })
      })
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

/** What a button needs, for a film as for a sound. */
export type Playing = Pick<Film, 'isPlaying' | 'play' | 'pause'>
const toggle = ({ isPlaying, play, pause }: Playing): void =>
  isPlaying ? pause() : play()

/** Only one plays at a time. */
function stopOthers(own: HTMLMediaElement): void {
  for (const one of document.querySelectorAll<HTMLMediaElement>('video, audio'))
    if (one !== own) one.pause()
}

/** What a player has to listen to, so that the film knows what happens. */
export const following = (
  { learn }: Pick<Player, 'learn'>,
  onPlay?: () => void
) => ({
  onLoadedMetadata: ({ currentTarget }: SyntheticEvent<HTMLMediaElement>) =>
    learn({ length: currentTarget.duration }),
  onPlay: ({ currentTarget }: SyntheticEvent<HTMLMediaElement>) => {
    stopOthers(currentTarget)
    learn({ isPlaying: true, hasBegun: true })
    onPlay?.()
  },
  onPause: () => learn({ isPlaying: false }),
  onTimeUpdate: ({ currentTarget }: SyntheticEvent<HTMLMediaElement>) =>
    learn({ time: currentTarget.currentTime }),
  onError: ({ currentTarget }: SyntheticEvent<HTMLMediaElement>) =>
    learn({ problem: `It cannot be played: ${currentTarget.error?.message}` }),
})

/** Goes to any place of a film. */
export const Seek = ({
  film: { time, goTo },
  length,
  label,
  style,
}: {
  film: Pick<Film, 'time' | 'goTo'>
  /** Undefined until it is known. */
  length: number | undefined
  label: string
  style?: CSSProperties
}): JSX.Element => (
  <input
    type="range"
    aria-label={label}
    aria-valuetext={clock(time)}
    min={0}
    max={length ?? 0}
    step={0.1}
    value={time}
    disabled={length === undefined}
    style={style}
    onChange={({ target }) => goTo(target.valueAsNumber)}
  />
)

export function FilmScreen({
  film,
  src,
  poster,
  title,
  onPlay,
  isSmall = false,
}: {
  film: Player
  src: string
  /** A picture to show until it plays: a video often begins with an empty one. */
  poster: string | undefined
  title: string
  onPlay?: () => void
  /** One of several: it loads little before it plays, and nothing covers it. */
  isSmall?: boolean
}): JSX.Element {
  const { player, hasBegun, problem } = film
  return (
    <>
      <div className="screen">
        <video
          ref={player}
          src={src}
          poster={poster}
          aria-label={title}
          preload={isSmall ? 'metadata' : 'auto'}
          playsInline
          onClick={() => toggle(film)}
          {...following(film, onPlay)}
        />
        {!hasBegun && !isSmall && (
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

export function PlayButton({
  film,
  className = 'solid dark',
  name,
  children = (word) => word,
}: {
  film: Playing
  className?: string
  /** Needed if there are several on a page. */
  name?: string
  children?: (word: string) => ReactNode
}): JSX.Element {
  const word = film.isPlaying ? 'Pause' : 'Play'
  return (
    <button
      type="button"
      className={className}
      aria-label={name && `${word} ${name}`}
      onClick={() => toggle(film)}
    >
      {children(word)}
    </button>
  )
}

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
  label,
  children = 'Full screen',
}: {
  film: Film
  className: string
  /** Needed if there are no words in it. */
  label?: string
  children?: ReactNode
}): JSX.Element | null =>
  document.fullscreenEnabled ||
  'webkitEnterFullscreen' in HTMLVideoElement.prototype ? (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={() => player.current && fillScreen(player.current)}
    >
      {children}
    </button>
  ) : null
