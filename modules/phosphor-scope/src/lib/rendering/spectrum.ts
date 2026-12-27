import type { Point, Trace } from './trace'

/** Low frequencies on the left, on a logarithmic scale. */
export const spectrum: Trace = {
  style: {
    lineJoin: 'miter',
    lineCap: 'butt',
    hotspotWidth: 0.3,
    hotspotAlpha: 0.4,
  },
  getPoints({ frequencyData }, size, { gain, density }) {
    const points: Point[] = []
    const last = frequencyData.length - 1
    const logMax = Math.log(frequencyData.length)
    const count = Math.floor(size * density * 0.5)
    for (let i = 0; i < count; i++) {
      const position = i / count
      const bin = Math.min(Math.floor(Math.exp(position * logMax)), last)
      const level = Math.pow(frequencyData[bin] / 255, 0.7) * gain
      points.push({ x: position * size, y: size - level * size * 0.85 })
    }
    return points
  },
}
