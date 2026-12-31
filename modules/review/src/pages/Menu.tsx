import { useEffect, useState } from 'react'
import { errorMessage } from '@videocontrol/video-core'
import { logOut } from '@/door/visitor'
import type { PageLink, PagePath } from '@/pages/contents'
import { useTalking } from '@/pages/talking'
import { videosHere } from '@/videosHere'
import type { Review } from '@/view'

export interface MenuItem {
  /** Of the part of the page. */
  id: string
  label: string
  /** Whether it is a part of the one above it. */
  isInner?: boolean
  note?: string
}

/** How far below the top a part counts as the one that is read. */
const READING = 280

/** The part of the page that is in view. */
function useInView(items: readonly MenuItem[]): string | undefined {
  const [inView, setInView] = useState(items[0]?.id)
  useEffect(() => {
    const look = () => {
      const begun = items.filter(({ id }) => {
        const part = document.getElementById(id)
        return part && part.getBoundingClientRect().top < READING
      })
      setInView((begun.at(-1) ?? items[0])?.id)
    }
    look()
    window.addEventListener('scroll', look, { passive: true })
    return () => window.removeEventListener('scroll', look)
  }, [items])
  return inView
}

/** Who is logged in, and the way out. */
function LogOut(): JSX.Element | null {
  const { me } = useTalking()
  const [problem, setProblem] = useState<string>()
  const [hasOthers, setHasOthers] = useState(false)
  useEffect(() => {
    if (!me.isLoggedIn) return
    videosHere().then(
      (videos) => setHasOthers(videos.length > 1),
      (error: unknown) => setProblem(errorMessage(error))
    )
  }, [me.isLoggedIn])
  if (!me.isLoggedIn) return null
  return (
    // The list stays open, or nobody would see what went wrong
    <div className="menu-out" onClick={(event) => event.stopPropagation()}>
      {hasOthers && (
        <a className="jump" href="/">
          Your videos
        </a>
      )}
      <span className="small">You are logged in as {me.name}</span>
      <button
        type="button"
        className="jump"
        onClick={() =>
          logOut().catch((error: unknown) => setProblem(errorMessage(error)))
        }
      >
        Log out
      </button>
      {problem !== undefined && <span role="alert">{problem}</span>}
    </div>
  )
}

/** What is on the page. It stays in view. */
export function Menu({
  review,
  page,
  pages,
  items,
}: {
  review: Review
  pages: readonly PageLink[]
  page: PagePath
  items: readonly MenuItem[]
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const inView = useInView(items)
  // The other pages have a main heading of its own
  const Title = page === './' ? 'h1' : 'div'
  return (
    <div className="side">
      <div className="menu-head">
        <div>
          <Title className="menu-title">{review.title}</Title>
          <div className="small">{review.stage}</div>
        </div>
        <button
          type="button"
          className="solid menu-button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Contents'}
        </button>
      </div>
      <nav
        aria-label="Contents"
        className={`menu-list ${open ? 'open' : ''}`}
        onClick={() => setOpen(false)}
      >
        {pages.map(({ path, label, note }) => (
          <div key={path}>
            <a
              className="menu-page"
              href={path}
              aria-current={path === page ? 'page' : undefined}
            >
              {label}
              {note !== undefined && <span className="small">{note}</span>}
            </a>
            {path === page &&
              items.map(({ id, label: name, note: about, isInner }) => (
                <a
                  key={id}
                  className={isInner ? 'menu-inner' : undefined}
                  href={`#${id}`}
                  aria-current={id === inView ? 'true' : undefined}
                >
                  {name}
                  {about !== undefined && (
                    <span className="small">{about}</span>
                  )}
                </a>
              ))}
          </div>
        ))}
        <LogOut />
      </nav>
    </div>
  )
}
