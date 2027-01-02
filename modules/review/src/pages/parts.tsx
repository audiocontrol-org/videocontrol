/** Small parts that several pages show. */
import { useEffect, useState, type ReactNode } from 'react'
import { useTalking } from '@/pages/talking'
import { addressOf } from '@/address'
import { STATES } from '@/pages/words'
import type { SceneState } from '@/view'

/** Gives the address of a file of the review, in the edition that is shown. */
export function useFileUrl(): (id: string) => string {
  const { edition } = useTalking()
  return (id) => `.${addressOf(edition, id)}`
}

/** A picture of the review, by the id of its file. */
export function Picture({
  id,
  ...rest
}: {
  id: string
  alt: string
  loading?: 'lazy'
}): JSX.Element {
  const urlOf = useFileUrl()
  return <img src={urlOf(id)} {...rest} />
}

/** A way to an item of the newest round. */
export interface ItemLink {
  /** Of the part of the page. */
  id: string
  name: string
  scenes: readonly string[]
  shot: string | undefined
}

export const ItemLinks = ({
  items,
}: {
  items: readonly ItemLink[]
}): JSX.Element => (
  <>
    {items.map(({ id, name }) => (
      <button key={id} type="button" className="jump" onClick={() => goTo(id)}>
        In this round: {name}
      </button>
    ))}
  </>
)

export const Swatch = ({ state }: { state: SceneState }): JSX.Element => (
  <span aria-hidden="true" className={`swatch is-${state}`} />
)

export const StateName = ({ state }: { state: SceneState }): JSX.Element => (
  <span className="state">
    <Swatch state={state} />
    {STATES[state].label}
  </span>
)

/** What a row is about, and beside it all there is to say. */
export const Row = ({
  name,
  children,
}: {
  name: ReactNode
  children: ReactNode
}): JSX.Element => (
  <div className="row">
    <div className="row-name stack close">{name}</div>
    <div className="row-rest stack">{children}</div>
  </div>
)

const LOOP =
  'M118 9C78 1 20 9 10 40C3 72 56 87 102 82C146 77 157 49 143 25C131 7 92 3 52 13'

/** A wax pencil's mark around what was chosen. */
const Ring = (): JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 160 90" preserveAspectRatio="none">
    <path
      d={LOOP}
      fill="none"
      stroke="#1b1d20"
      strokeWidth="2.6"
      opacity=".55"
    />
    <path d={LOOP} fill="none" stroke="#ffd22e" strokeWidth="1.7" />
  </svg>
)

/** Something with the ring around it, if it was chosen. */
export const Ringed = ({
  isChosen,
  children,
}: {
  isChosen: boolean
  children: ReactNode
}): JSX.Element => (
  <div className={isChosen ? 'chosen' : ''}>
    {children}
    {isChosen && <Ring />}
  </div>
)

const NARROW = '(max-width: 900px)'

export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  useEffect(() => {
    const query = matchMedia(NARROW)
    const follow = () => setNarrow(query.matches)
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])
  return narrow
}

/** Opens what a part of the page is folded away in, or the part itself. */
export function unfold(part: Element): void {
  const folded = part.closest('details')
  if (folded) folded.open = true
}

/** For a link within the page. The browser goes there, but does not unfold it. */
export function unfoldFor(href: string): void {
  const part = document.getElementById(href.slice(href.indexOf('#') + 1))
  if (part) unfold(part)
}

/** Brings a part of the page into view, for a keyboard as well. */
export function goTo(id: string): void {
  const part = document.getElementById(id)
  if (!part) return
  unfold(part)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  part.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
  part.focus({ preventScroll: true })
}
