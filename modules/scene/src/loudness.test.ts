import { describe, expect, it } from 'vitest'
import { createLoudness } from './loudness'

const RATE = 8000

/** One second of a 100 Hz tone. */
const tone = (level: number): Float32Array =>
  Float32Array.from(
    { length: RATE },
    (_value, i) => level * Math.sin((2 * Math.PI * 100 * i) / RATE)
  )

describe('createLoudness', () => {
  it('is half as much for a tone at half volume', () => {
    const full = createLoudness([tone(1)], RATE)(0.5)
    const half = createLoudness([tone(0.5)], RATE)(0.5)
    expect(full).toBeCloseTo(Math.SQRT1_2, 6)
    expect(half).toBeCloseTo(full / 2, 6)
  })

  it('is 0 in silence, and before and after the sound', () => {
    expect(createLoudness([new Float32Array(RATE)], RATE)(0.5)).toBe(0)
    const loudness = createLoudness([tone(1)], RATE)
    expect(loudness(-1)).toBe(0)
    expect(loudness(2)).toBe(0)
  })

  it('looks at the 0.1 s around the time', () => {
    const click = new Float32Array(RATE)
    click[RATE / 2] = 1
    const loudness = createLoudness([click], RATE)
    expect(loudness(0.46)).toBeGreaterThan(0)
    expect(loudness(0.54)).toBeGreaterThan(0)
    expect(loudness(0.44)).toBe(0)
    expect(loudness(0.56)).toBe(0)
  })

  it('takes the mean of all channels', () => {
    const left = createLoudness([tone(1), new Float32Array(RATE)], RATE)
    expect(left(0.5)).toBeCloseTo(0.5, 6)
  })

  it('is never above 1', () => {
    const loudness = createLoudness([new Float32Array(RATE).fill(1.5)], RATE)
    expect(loudness(0.5)).toBe(1)
  })

  it('refuses a sound without channels, a bad rate and a bad time', () => {
    expect(() => createLoudness([], RATE)).toThrow('no channels')
    expect(() => createLoudness([tone(1)], 0)).toThrow('sample rate')
    expect(() => createLoudness([tone(1)], RATE)(NaN)).toThrow('time')
  })
})
