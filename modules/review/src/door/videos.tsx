/** Lists the videos that somebody is invited to, once they are logged in. */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { goesOnToGoal } from '@/door/goal'
import { askForWays, logOut } from '@/door/visitor'
import { videosHere, type VideoHere } from '@/videosHere'

const NOT_NOW = 'It does not work at the moment. Try it again later'

function List({
  videos,
  as,
}: {
  videos: readonly VideoHere[]
  as: string | undefined
}): JSX.Element {
  const [problem, setProblem] = useState<string>()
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
        {as !== undefined && <span>You are logged in as {as}</span>}
        <button
          type="button"
          onClick={() => logOut().catch(() => setProblem(NOT_NOW))}
        >
          Log out
        </button>
        {problem !== undefined && <span role="alert">{problem}</span>}
      </div>
    </>
  )
}

const place = document.getElementById('door')
if (!place) throw new Error('The page has no place for the list')
const root = createRoot(place)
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
