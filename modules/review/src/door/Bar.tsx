/** The bar across the top of every page, with the menu for the whole place. */
import type { ReactNode } from 'react'
import type { Covering } from '@/door/cover'
import { LoggedIn } from '@/door/LoggedIn'
import type { VideoHere, Visitor } from '@/videosHere'

const LINES = 'M0 2H20M0 8H20M0 14H20'
const CROSS = 'M3 1L17 15M17 1L3 15'

interface MenuProps {
  me: Visitor
  /** Undefined until they are known. */
  videos: readonly VideoHere[] | undefined
  problem?: string
}

function PlaceMenu({ me, videos, problem }: MenuProps): JSX.Element {
  const [, here] = location.pathname.split('/')
  return (
    <nav aria-label="Menu" className="panel">
      {/* With one video, there is no list to go to */}
      {videos && videos.length > 1 ? (
        <a className="all" href="/">
          Your videos
        </a>
      ) : (
        <div className="all">Your videos</div>
      )}
      {videos?.map(({ name, title }) => (
        <a
          key={name}
          href={`/${name}/`}
          aria-current={name === here ? 'page' : undefined}
        >
          {title}
          {name === here && <small>You are here</small>}
        </a>
      ))}
      {problem !== undefined && <p role="alert">{problem}</p>}
      <LoggedIn me={me} />
    </nav>
  )
}

export function Bar({
  cover: { open, toggle, close },
  children,
  ...menu
}: MenuProps & { cover: Covering; children?: ReactNode }): JSX.Element {
  const isOpen = open === 'menu'
  return (
    <>
      <header className="bar">
        <button
          type="button"
          className="to-menu"
          aria-expanded={isOpen}
          onClick={({ currentTarget }) => toggle('menu', currentTarget)}
        >
          <svg aria-hidden="true" width="20" height="16" viewBox="0 0 20 16">
            <path
              d={isOpen ? CROSS : LINES}
              stroke="currentColor"
              strokeWidth="2.5"
            />
          </svg>
          Menu
        </button>
        {isOpen && <PlaceMenu {...menu} />}
        {children}
      </header>
      {open !== undefined && <div className="shade" onClick={close} />}
    </>
  )
}
