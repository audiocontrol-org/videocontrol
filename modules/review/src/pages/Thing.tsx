/** What stands for something: a picture, or whatever is in the scrapbook. */
import type { ReactNode } from 'react'
import { Ring } from '@/pages/parts'
import { ScrapFilm, ScrapSound } from '@/pages/ScrapFilm'
import { useTalking } from '@/pages/talking'
import { Viewable } from '@/pages/Viewable'
import { scrapOf } from '@/scraps'
import type { Scrap, Seen } from '@/view'

const Ringed = ({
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

export function ScrapThing({
  scrap: { name, is },
  isChosen = false,
}: {
  scrap: Scrap
  isChosen?: boolean
}): JSX.Element {
  switch (is.type) {
    case 'film':
      return <ScrapFilm name={name} film={is} isChosen={isChosen} />
    case 'picture':
      return (
        <Ringed isChosen={isChosen}>
          <Viewable id={is.file} alt={is.alt} loading="lazy" />
        </Ringed>
      )
    case 'sound':
      return <ScrapSound name={name} sound={is} />
    case 'note':
      return (
        <Ringed isChosen={isChosen}>
          <p className="scrap-note">{is.text}</p>
        </Ringed>
      )
    case 'missing':
      return (
        <p className="scrap-missing">
          Its file is not on this computer: {is.path}. Put it there, and it
          shows again.
        </p>
      )
  }
}

export function SeenThing({
  seen,
  isChosen,
}: {
  seen: Seen
  isChosen: boolean
}): JSX.Element {
  const talking = useTalking()
  if ('picture' in seen)
    return (
      <Ringed isChosen={isChosen}>
        <Viewable id={seen.picture} alt={seen.alt} />
      </Ringed>
    )
  const scrap = scrapOf(talking, seen.scrap)
  return scrap ? (
    <ScrapThing scrap={scrap} isChosen={isChosen} />
  ) : (
    <p className="scrap-missing">This cannot be shown at the moment.</p>
  )
}
