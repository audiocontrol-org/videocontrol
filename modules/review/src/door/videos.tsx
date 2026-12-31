/** Lists the videos that somebody can open. */
import { Bar } from '@/door/Bar'
import { outOfReach, useCover } from '@/door/cover'
import { goesOnToGoal } from '@/door/goal'
import { NOT_NOW } from '@/door/LoggedIn'
import { mountAt } from '@/door/mount'
import { videosHere, type Here } from '@/videosHere'

function List({ me, videos }: Here): JSX.Element {
  const cover = useCover()
  return (
    <>
      <Bar cover={cover} me={me} videos={videos} />
      <main {...outOfReach(cover.open !== undefined)}>
        <h1>Your videos</h1>
        <ul className="videos">
          {videos.map(({ name, title, stage }) => (
            <li key={name}>
              <a href={`/${name}/`}>
                <b>{title}</b>
                <span>{stage}</span>
              </a>
            </li>
          ))}
        </ul>
      </main>
    </>
  )
}

const { root } = mountAt('videos')
if (!goesOnToGoal())
  videosHere().then(
    (here) => root.render(<List {...here} />),
    () =>
      root.render(
        <main>
          <h1>Your videos</h1>
          <p role="alert">{NOT_NOW}</p>
        </main>
      )
  )
