import { sampleStep, toSample } from './trace'
import type { Point, Trace } from './trace'

export const waveform: Trace = {
  style: {
    lineJoin: 'round',
    lineCap: 'round',
    hotspotWidth: 0.4,
    hotspotAlpha: 0.5,
  },
  getPoints({ timeDomainLeft }, size, { gain, density }) {
    const points: Point[] = []
    const count = timeDomainLeft.length
    for (let i = 0; i < count; i += sampleStep(density)) {
      points.push({
        x: (i / count) * size,
        y: size / 2 - toSample(timeDomainLeft[i], gain) * (size * 0.4),
      })
    }
    return points
  },
}
