/**
 * The page for friends: a title and a video. The gate has written the title, and
 * where the video is if that is not here, and its picture if there is one.
 */
import { mountAt } from '@/door/mount'
import { clock } from '@/film/clock'
import { FilmScreen, FullScreen, PlayButton, Seek, useFilm } from '@/film/Film'

const Watch = ({
  title,
  src,
  poster,
}: {
  title: string
  src: string
  poster: string | undefined
}): JSX.Element => {
  const film = useFilm()
  const { time, length } = film
  return (
    <>
      <h1>{title}</h1>
      <FilmScreen film={film} src={src} poster={poster} title={title} />
      <div className="controls">
        <PlayButton film={film} />
        <Seek
          film={film}
          length={length}
          label="Place in the video"
          style={{
            backgroundSize: `${length ? (time / length) * 100 : 0}% 6px, 100% 6px`,
          }}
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

const { root, element } = mountAt('watch')
const own = location.pathname.replace(/\/$/, '')
const { film, picture } = element.dataset
/** Both are somewhere else if the film is, and below this page otherwise. */
const urlOf = (file: string) => (film ? file : `${own}/${file}`)
root.render(
  <Watch
    title={document.title}
    src={urlOf(film || 'video.mp4')}
    poster={picture ? urlOf(picture) : undefined}
  />
)
