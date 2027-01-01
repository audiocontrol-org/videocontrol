import { useEffect, useState } from 'react'
import type { PageLink } from '@/pages/contents'
import { unfold } from '@/pages/parts'
import type { PagePath } from '@/paths'

export interface MenuItem {
  /** Of the part of the page. */
  id: string
  label: string
  /** Whether it is a part of the one above it. */
  isInner?: boolean
  note?: string
}

/** How far below the top a part counts as the one that is read. */
const READING = 336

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

/** What is on the page. It stays in view, and on a phone the bar opens it. */
export function Menu({
  page,
  pages,
  items,
  isOpen,
  close,
}: {
  pages: readonly PageLink[]
  page: PagePath
  items: readonly MenuItem[]
  isOpen: boolean
  close(): void
}): JSX.Element {
  const inView = useInView(items)
  return (
    <div className="side">
      <nav
        aria-label="Contents"
        className={`menu-list ${isOpen ? 'open' : ''}`}
        onClick={close}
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
                  // The browser goes there, but does not unfold it
                  onClick={() => {
                    const part = document.getElementById(id)
                    if (part) unfold(part)
                  }}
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
      </nav>
    </div>
  )
}
