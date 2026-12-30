import { useState } from 'react'
import type { Area, Stop } from '@videocontrol/project'
import {
  areaLook,
  areaText,
  countText,
  lookOf,
  placeOfStop,
  stopText,
  type StopLook,
} from '@/pages/words'
import type { Review } from '@/view'

/** A stop, or on a phone a whole neighborhood that is folded into one. */
interface Mark {
  key: string
  look: StopLook
  says: string
  stop: Stop | undefined
}

const marksOf = (area: Area, folded: boolean): Mark[] =>
  folded && area.stops.length > 0
    ? [
        {
          key: area.id,
          look: areaLook(area),
          says: `${area.title}, ${areaText(area)}`,
          stop: undefined,
        },
      ]
    : area.stops.map((stop) => ({
        key: stop.id,
        look: lookOf(stop),
        says: `${area.title}: ${stopText(stop)}`,
        stop,
      }))

/** The map of the work, at the top of every page. */
export function WorkMap({
  review,
  narrow,
}: {
  review: Review
  narrow: boolean
}): JSX.Element {
  const { map } = review
  const now = map.find(({ stops }) => stops.some(({ here }) => here)) ?? map[0]
  const [unfolded, unfold] = useState(now.id)
  const [pointed, point] = useState<Stop>()
  const open = map.find(({ id }) => id === unfolded) ?? now
  const rows = map.map((area) => ({
    area,
    marks: marksOf(area, narrow && area !== open),
  }))
  const line = rows.flatMap(({ marks }) => marks)
  const textOf = (area: Area): string =>
    pointed && area.stops.includes(pointed) ? stopText(pointed) : areaText(area)

  return (
    <nav aria-label="Map of the work">
      {narrow && (
        <div className="area-now">
          {[open.title, countText(open.stops).toLowerCase()]
            .filter((part) => part !== '')
            .join(', ')}
        </div>
      )}
      <div className="map">
        {rows.map(({ area, marks }) => (
          <div
            key={area.id}
            className="area"
            style={{
              flex:
                narrow && area !== open
                  ? '0 0 27px'
                  : `${Math.max(marks.length, 1)} 1 ${narrow ? '0' : '90px'}`,
            }}
          >
            {!narrow && (
              <div className={`area-name ${area === now ? 'area-now' : ''}`}>
                {area.title}
              </div>
            )}
            <div
              className={`track ${marks.length === 0 ? 'track-unknown' : ''}`}
            >
              {marks.map((mark) => {
                const index = line.indexOf(mark)
                const next = line.at(index + 1)
                const common = {
                  className: [
                    'at',
                    isAhead(mark) ? '' : 'behind',
                    next && !isAhead(next) ? 'next-behind' : '',
                    index === 0 ? 'first' : '',
                    index === line.length - 1 ? 'last' : '',
                  ].join(' '),
                  'aria-label': mark.says,
                }
                const dot = <span className={`dot dot-${mark.look}`} />
                const { stop } = mark
                return stop ? (
                  <a
                    {...common}
                    key={mark.key}
                    href={placeOfStop(review, area, stop)}
                    aria-current={stop.here ? 'step' : undefined}
                    onMouseEnter={() => point(stop)}
                    onMouseLeave={() => point(undefined)}
                    onFocus={() => point(stop)}
                    onBlur={() => point(undefined)}
                  >
                    {dot}
                  </a>
                ) : (
                  <button
                    {...common}
                    key={mark.key}
                    type="button"
                    onClick={() => unfold(area.id)}
                  >
                    {dot}
                  </button>
                )
              })}
            </div>
            {!narrow && (
              <div className={`area-text ${area === now ? 'area-now' : ''}`}>
                {textOf(area)}
              </div>
            )}
          </div>
        ))}
      </div>
      {narrow && (
        <div>
          {open.stops.length === 0 ? 'Nothing is known here yet' : textOf(open)}
        </div>
      )}
    </nav>
  )
}

const isAhead = ({ look }: Mark): boolean => look === 'open'
