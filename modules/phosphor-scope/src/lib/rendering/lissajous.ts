import { sampleStep, deflect } from './trace'
import type { Point, Trace } from './trace'

/** The left channel moves the beam across and the right one moves it up. */
export const lissajous: Trace = {
  style: {
    lineJoin: 'round',
    lineCap: 'round',
    hotspotWidth: 0.3,
    hotspotAlpha: 0.8,
  },
  getPoints({ timeDomainLeft, timeDomainRight }, screen, { gain, density }) {
    const points: Point[] = []
    const count = Math.min(timeDomainLeft.length, timeDomainRight.length)
    const { center } = screen
    for (let i = 0; i < count; i += sampleStep(density)) {
      points.push({
        x: center.x + deflect(timeDomainLeft[i], gain, screen),
        y: center.y - deflect(timeDomainRight[i], gain, screen),
      })
    }
    return points
  },
}
