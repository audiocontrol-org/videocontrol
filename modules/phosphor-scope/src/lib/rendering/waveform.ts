import { sampleStep, deflect } from './trace'
import type { Point, Trace } from './trace'

export const waveform: Trace = {
  style: {
    lineJoin: 'round',
    lineCap: 'round',
    hotspotWidth: 0.4,
    hotspotAlpha: 0.8,
  },
  getPoints({ timeDomainLeft }, screen, { gain, density }) {
    const points: Point[] = []
    const count = timeDomainLeft.length
    for (let i = 0; i < count; i += sampleStep(density)) {
      points.push({
        x: (i / count) * screen.width,
        y: screen.center.y - deflect(timeDomainLeft[i], gain, screen),
      })
    }
    return points
  },
}
