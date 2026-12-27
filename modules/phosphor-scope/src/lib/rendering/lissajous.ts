import { sampleStep, toSample } from './trace'
import type { Point, Trace } from './trace'

/** The left channel moves the beam across and the right one moves it up. */
export const lissajous: Trace = {
  style: {
    lineJoin: 'round',
    lineCap: 'round',
    hotspotWidth: 0.3,
    hotspotAlpha: 0.5,
  },
  getPoints({ timeDomainLeft, timeDomainRight }, size, { gain, density }) {
    const points: Point[] = []
    const count = Math.min(timeDomainLeft.length, timeDomainRight.length)
    const center = size / 2
    const scale = size * 0.4
    for (let i = 0; i < count; i += sampleStep(density)) {
      points.push({
        x: center + toSample(timeDomainLeft[i], gain) * scale,
        y: center - toSample(timeDomainRight[i], gain) * scale,
      })
    }
    return points
  },
}
