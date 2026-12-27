import { FILM_FRAME_RATE } from '@videocontrol/video-core'
import { describe, expect, it } from 'vitest'
import { createDust } from './effects/projector/dust'
import { scratchesAt } from './effects/projector/scratches'

/** The effects were tuned on a page with this many pictures per second. */
const TUNED_RATE = 60

describe('effects at the film frame rate', () => {
  it('dust stays as long as on a page at 60 fps', () => {
    const pieces = 400
    let found = 0
    const dustAt = createDust(5)
    let last = dustAt(0, 0)[0].x
    let since = 0
    for (let frame = 1; found < pieces; frame++) {
      const { x } = dustAt(frame, 0)[0]
      if (x === last) continue
      since = frame
      last = x
      found++
    }
    // The last piece left when the pictures of all of them had passed
    const seconds = since / pieces / FILM_FRAME_RATE
    // It had a life of 60 to 259 pictures, and one more at the end
    expect(Math.abs(seconds - 160.5 / TUNED_RATE)).toBeLessThan(0.2)
  })

  it('scratches appear as often and show as long as on a page at 60 fps', () => {
    const seconds = 2000
    const seen = new Set<number>()
    let visible = 0
    for (let frame = 0; frame < seconds * FILM_FRAME_RATE; frame++) {
      for (const { x, life } of scratchesAt(5, frame, 1)) {
        seen.add(x)
        if (life > 0) visible++
      }
    }
    const shownFor = visible / seen.size / FILM_FRAME_RATE

    const perSecond = seen.size / seconds
    expect(Math.abs(perSecond / (0.08 * TUNED_RATE) - 1)).toBeLessThan(0.08)
    // It had a life of 2 to 9 pictures
    expect(Math.abs(shownFor / (5.5 / TUNED_RATE) - 1)).toBeLessThan(0.08)
  })
})
