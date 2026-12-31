/** Films and sounds of the scrapbook, with their controls beside them. */
import { clock } from '@/film/clock'
import {
  FilmScreen,
  following,
  FullScreen,
  Seek,
  toggle,
  useFilm,
  type Film,
} from '@/film/Film'
import { Ring, useFileUrl } from '@/pages/parts'
import { Corners } from '@/pages/Viewable'
import type { Scrap } from '@/view'

type Of<Type> = Extract<Scrap['is'], { type: Type }>

const PLAY = 'M3 0L18 9L3 18Z'
const PAUSE = 'M3 1H7V17H3ZM11 1H15V17H11Z'

const PlayIcon = ({
  film,
  name,
  hasWord = false,
}: {
  film: Pick<Film, 'isPlaying' | 'play' | 'pause'>
  name: string
  hasWord?: boolean
}): JSX.Element => {
  const word = film.isPlaying ? 'Pause' : 'Play'
  return (
    <button
      type="button"
      className="play-scrap"
      aria-label={`${word} ${name}`}
      onClick={() => toggle(film)}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
        <path d={film.isPlaying ? PAUSE : PLAY} fill="currentColor" />
      </svg>
      {hasWord && word}
    </button>
  )
}

const Time = ({ now, length }: { now: number; length: number }) => (
  <span className="time">
    {clock(now)} / {clock(length)}
  </span>
)

export function ScrapFilm({
  name,
  film: { file, still, length },
  isChosen = false,
}: {
  name: string
  film: Of<'film'>
  isChosen?: boolean
}): JSX.Element {
  const urlOf = useFileUrl()
  const film = useFilm()
  const { time, isPlaying } = film
  return (
    <div className="scrap-film">
      <div className={isChosen ? 'chosen' : ''}>
        <FilmScreen
          film={film}
          src={urlOf(file)}
          poster={urlOf(still)}
          title={name}
          isSmall
        />
        {/* Nothing lies over a film while somebody watches it */}
        {isChosen && !isPlaying && <Ring />}
      </div>
      <div className="scrap-strip">
        <PlayIcon film={film} name={name} hasWord />
        <Time now={time} length={length} />
        <Seek film={film} length={length} label={`Place in ${name}`} />
        <FullScreen film={film} className="fill" label={`Full screen: ${name}`}>
          <Corners />
        </FullScreen>
      </div>
    </div>
  )
}

/** Half the height of the picture of a sound. */
const HALF = 40
/** How far one bar is from the next. */
const STEP = 7

const waveOf = (loudness: readonly number[]): string =>
  loudness
    .map((value, index) => {
      const tall = Math.max(1, (value / 100) * (HALF - 2))
      return `M${index * STEP + STEP / 2} ${HALF - tall}V${HALF + tall}`
    })
    .join('')

export function ScrapSound({
  name,
  sound: { file, length, loudness },
}: {
  name: string
  sound: Of<'sound'>
}): JSX.Element {
  const urlOf = useFileUrl()
  const film = useFilm<HTMLAudioElement>()
  const { player, time, problem } = film
  const width = loudness.length * STEP
  const at = Math.min(1, time / length) * width
  return (
    <>
      <div className="scrap-sound">
        <audio
          ref={player}
          src={urlOf(file)}
          preload="metadata"
          {...following(film)}
        />
        <PlayIcon film={film} name={name} />
        <div className="wave">
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${width} ${HALF * 2}`}
            preserveAspectRatio="none"
          >
            <path
              d={waveOf(loudness)}
              stroke="currentColor"
              strokeWidth="3.4"
            />
            <path d={`M${at} 0V${HALF * 2}`} className="wave-now" />
          </svg>
          {/* It lies over the picture, so that one can press any place there */}
          <Seek film={film} length={length} label={`Place in ${name}`} />
        </div>
        <Time now={time} length={length} />
      </div>
      {problem !== undefined && <p role="alert">{problem}</p>}
    </>
  )
}
