/** The page for friends: a title and a video. The gate has written the title. */
import { createRoot } from 'react-dom/client'
import { clock } from '@/film/clock'
import { FilmScreen, FullScreen, PlayButton, useFilm } from '@/film/Film'

const Watch = ({ title, src }: { title: string; src: string }): JSX.Element => {
  const film = useFilm()
  const { time, length } = film
  return (
    <>
      <h1>{title}</h1>
      <FilmScreen film={film} src={src} title={title} />
      <div className="controls">
        <PlayButton film={film} />
        <input
          type="range"
          aria-label="Place in the video"
          aria-valuetext={clock(time)}
          min={0}
          max={length ?? 0}
          step={0.1}
          value={time}
          disabled={length === undefined}
          style={{
            backgroundSize: `${length ? (time / length) * 100 : 0}% 6px, 100% 6px`,
          }}
          onChange={({ target }) => film.goTo(target.valueAsNumber)}
        />
        <span className="time">
          {clock(time)}
          {length !== undefined && ` of ${clock(length)}`}
        </span>
        <FullScreen film={film} className="solid" />
      </div>
    </>
  )
}

const place = document.getElementById('watch')
if (!place) throw new Error('The page has no place for the video')
createRoot(place).render(
  <Watch
    title={document.title}
    src={`${location.pathname.replace(/\/$/, '')}/video.mp4`}
  />
)
