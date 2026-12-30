import { projector } from '@videocontrol/animation'
import type { Moment } from '@videocontrol/animation'
import { createFakeContext, createTarget } from '@videocontrol/animation/fakes'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useFilmStore, useScopeStore } from '@/stores'
import { createPictureSource } from './pictureSource'

let seeds: number[]
let moments: Moment[]

beforeEach(() => {
  seeds = []
  moments = []
  vi.stubGlobal('document', {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => createFakeContext(),
    }),
  })
  vi.spyOn(projector, 'create').mockImplementation((seed) => {
    seeds.push(seed)
    return (_target, _picture, _area, moment) => {
      moments.push(moment)
    }
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function newSource() {
  return createPictureSource(
    () => ({
      format: 'square',
      scope: useScopeStore.getInitialState().params,
      film: useFilmStore.getInitialState().params,
    }),
    () => null,
    document.createElement('canvas')
  )
}

it('gives the film effects a new frame number for each picture', () => {
  const source = newSource()
  const page = createTarget()
  // A start from which counting by the page's clock would repeat numbers
  const start = 24 * (1000 / 24) - 6
  for (let i = 0; i < 120; i++) source.drawFrame(page, start + (i * 1000) / 60)

  expect(moments.map(({ frame }) => frame)).toEqual(
    Array.from({ length: 48 }, (_value, i) => i)
  )
  expect(moments[0].time).toBe(start / 1000)
})

it('gives each new drawer its own seed for the film effects', () => {
  const source = newSource()
  source.restart()
  source.restart()

  expect(new Set(seeds).size).toBe(3)
})
