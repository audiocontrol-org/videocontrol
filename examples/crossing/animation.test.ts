import { readFileSync } from 'node:fs'
import { parseWordList } from '@videocontrol/animation'
import { describe, expect, it } from 'vitest'
import animation, { CLICKS } from '@/animation'
import { soundAt } from '@/sound'

describe('the example animation', () => {
  it('has six words on two lines, all sung before it ends', () => {
    const file = new URL('words.json', import.meta.url)
    const words = parseWordList(JSON.parse(readFileSync(file, 'utf8')))
    expect(words.map((word) => word.line)).toEqual([0, 0, 0, 1, 1, 1])
    expect(words[5].end).toBeLessThan(animation.seconds)
  })

  it('has a click at each time that is much louder than the melody', () => {
    const loudest = (from: number, to: number) => {
      let level = 0
      for (let t = from; t < to; t += 1 / 48_000) {
        level = Math.max(level, Math.abs(soundAt(t)))
      }
      return level
    }
    const levels = [0, ...CLICKS].map((click, i) => {
      const next = CLICKS[i] ?? animation.seconds
      return loudest(click + 0.1, next)
    })
    expect(Math.max(...levels)).toBeLessThan(0.3)
    for (const click of CLICKS) {
      expect(loudest(click, click + 0.005)).toBeGreaterThan(0.45)
    }
  })
})
