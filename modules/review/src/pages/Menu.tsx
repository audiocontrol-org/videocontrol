import { useEffect, useState } from 'react'
import type { Review } from '@/view'

export interface MenuItem {
  /** Of the part of the page. */
  id: string
  label: string
  /** Whether it is a part of the one above it. */
  isInner?: boolean
  note?: string
}

const PAGES = [
  ['/', 'Review'],
  ['/foundations', 'Foundations'],
] as const
export type PagePath = (typeof PAGES)[number][0]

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

/** What is on the page. It stays in view. */
export function Menu({
  review,
  page,
  items,
}: {
  review: Review
  page: PagePath
  items: readonly MenuItem[]
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const inView = useInView(items)
  // The other page has a main heading of its own
  const Title = page === '/' ? 'h1' : 'div'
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
        {PAGES.map(([path, label]) => (
          <div key={path}>
            <a
              className="menu-page"
              href={path}
              aria-current={path === page ? 'page' : undefined}
            >
              {label}
            </a>
            {path === page &&
              items.map(({ id, label: name, note, isInner }) => (
                <a
                  key={id}
                  className={isInner ? 'menu-inner' : undefined}
                  href={`#${id}`}
                  aria-current={id === inView ? 'true' : undefined}
                >
                  {name}
                  {note !== undefined && <span className="small">{note}</span>}
                </a>
              ))}
          </div>
        ))}
      </nav>
    </div>
  )
}
