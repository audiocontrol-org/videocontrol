/** Lists the videos that somebody is invited to, once they are logged in. */
import { goesOnToGoal } from '@/door/goal'
import { LoggedIn, NOT_NOW } from '@/door/LoggedIn'
import { mountAt } from '@/door/mount'
import { askForWays } from '@/door/visitor'
import { videosHere, type VideoHere } from '@/videosHere'

function List({
  videos,
  as,
}: {
  videos: readonly VideoHere[]
  as: string | undefined
}): JSX.Element {
  return (
    <>
      <ul className="videos">
        {videos.map(({ name, title }) => (
          <li key={name}>
            <a href={`/${name}/`}>{title}</a>
          </li>
        ))}
      </ul>
      <div className="visitor">
        <LoggedIn as={as} />
      </div>
    </>
  )
}

const { root } = mountAt('door')
const show = (content: JSX.Element) =>
  root.render(
    <div className="screen">
      <h1>Your videos</h1>
      {content}
    </div>
  )
if (!goesOnToGoal())
  Promise.all([videosHere(), askForWays()]).then(
    ([videos, ways]) => show(<List videos={videos} as={ways?.as} />),
    () => show(<p role="alert">{NOT_NOW}</p>)
  )
