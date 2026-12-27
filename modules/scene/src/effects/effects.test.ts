import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createRecordingDocument,
  createTarget,
  type RecordingDocument,
} from '../canvas/canvas.fakes'
import { choose, type ApplyEffect, type Effect } from './effect'
import { createFilmContents } from './projector/contents'
import { projector } from './projector/projector'
import type { ProjectorSettings } from './projector/settings'

/** Every effect at its strongest, so that all of them draw something. */
const ALL: ProjectorSettings = {
  grain: 1,
  weave: 2,
  flicker: 0.6,
  scratches: 1,
  lightLeaks: 1,
  dust: 1,
  colorFade: 0.5,
}
const AREA = { x: 20, y: 10, width: 280, height: 160 }

let page: RecordingDocument

beforeEach(() => {
  page = createRecordingDocument()
  vi.stubGlobal('document', page.document)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function newPicture(width = 320, height = 180): HTMLCanvasElement {
  const picture = document.createElement('canvas')
  picture.width = width
  picture.height = height
  return picture
}

/** A drawer of the projector with its own canvases, ready to draw. */
function setUp(apply: ApplyEffect<ProjectorSettings>) {
  const target = createTarget()
  target.canvas.width = 320
  target.canvas.height = 180
  const picture = newPicture()
  return (frame: number) =>
    apply(target, picture, AREA, { frame, time: frame / 24 }, ALL)
}

/**
 * What the drawing of one picture does, after other pictures. Each drawer first
 * draws one other picture, so that what is drawn once for each size is left out.
 */
function callsFor(frame: number, before: number[], seed = 7): string[] {
  page = createRecordingDocument()
  vi.stubGlobal('document', page.document)
  const draw = setUp(projector.create(seed))
  draw(frame === 0 ? 1 : 0)
  for (const earlier of before) draw(earlier)
  page.clear()
  draw(frame)
  return page.calls()
}

/** The 500 pictures before picture 500. */
const EARLIER = Array.from({ length: 500 }, (_value, i) => i)

describe('projector', () => {
  it('draws a picture the same alone, in order and after a later one', () => {
    const alone = callsFor(500, [])

    expect(alone.length).toBeGreaterThan(50)
    expect(callsFor(500, EARLIER)).toEqual(alone)
    expect(callsFor(500, [900])).toEqual(alone)
  })

  it('has new grain on each picture', () => {
    const grain = (frame: number) =>
      callsFor(frame, []).filter((call) => call.includes('putImageData'))

    expect(grain(500)).toHaveLength(1)
    expect(grain(501)).not.toEqual(grain(500))
  })

  it('draws another picture for another seed', () => {
    expect(callsFor(500, [], 8)).not.toEqual(callsFor(500, [], 7))
  })

  it('shows scratches as often as the scope app did', () => {
    // At an intensity of 1, one started in 0.2 of the pictures and stayed for
    // 2.25 pictures on average
    const rate = 0.2 * 2.25
    const contents = createFilmContents(3)
    let shown = 0
    for (let frame = 0; frame < 2000; frame++) {
      shown += contents.scratchesAt(frame, 1).length
    }

    expect(Math.abs(shown / 2000 / rate - 1)).toBeLessThan(0.1)
  })

  it.each([0.05, 0.5, 1])('always has the dust particles for %f', (dust) => {
    const contents = createFilmContents(3)
    for (let frame = 0; frame < 2000; frame++) {
      expect(contents.dustAt(frame, dust)).toHaveLength(
        3 + Math.floor(dust * 15)
      )
    }
  })

  it('shows the same dust when asked in any order', () => {
    const ordered = createFilmContents(3)
    const expected = EARLIER.map((frame) => ordered.dustAt(frame, 1))
    const reversed = createFilmContents(3)

    for (const frame of [...EARLIER].reverse()) {
      expect(reversed.dustAt(frame, 1)).toEqual(expected[frame])
    }
  })

  it('fills a target of another size with the picture', () => {
    const apply = projector.create(1)
    const target = createTarget()
    target.canvas.width = 640
    target.canvas.height = 90

    page.clear()
    apply(target, newPicture(), AREA, { frame: 0, time: 0 }, ALL)

    expect(page.calls()).toContainEqual(
      expect.stringContaining('scale [2,0.5]')
    )
  })

  it.each<[string, Partial<ProjectorSettings>]>([
    ['grain', { grain: -1 }],
    ['color fade', { colorFade: Number.NaN }],
    ['dust', { dust: Infinity }],
  ])('refuses a wrong %s', (name, wrong) => {
    const draw = choose(projector, wrong).create(1)
    const moment = { frame: 0, time: 0 }

    expect(() => draw(createTarget(), newPicture(), AREA, moment)).toThrow(name)
  })

  it.each([
    { frame: 1.5, time: 0 },
    { frame: -1, time: 0 },
    { frame: 0, time: Number.NaN },
  ])('refuses the moment $frame at $time', (moment) => {
    const draw = choose(projector).create(1)

    expect(() => draw(createTarget(), newPicture(), AREA, moment)).toThrow(
      'must be'
    )
  })
})

describe('choose', () => {
  interface Both {
    first: number
    second: number
  }

  it('takes missing settings from the defaults, and passes the seed', () => {
    const seen: [number, Both][] = []
    const spy: Effect<Both> = {
      name: 'spy',
      defaults: { first: 1, second: 2 },
      create: (seed) => (_target, _picture, _area, _moment, settings) => {
        seen.push([seed, settings])
      },
    }

    const chosen = choose(spy, { second: 3 })
    const draw = chosen.create(9)
    draw(createTarget(), newPicture(), AREA, { frame: 0, time: 0 })

    expect(chosen.name).toBe('spy')
    expect(seen).toEqual([[9, { first: 1, second: 3 }]])
  })

  it('does not compile with a setting that the effect lacks', () => {
    // The type check fails if this line compiles
    // @ts-expect-error -- the projector has no sparkle
    expect(choose(projector, { sparkle: 1 }).name).toBe('projector')
  })
})
