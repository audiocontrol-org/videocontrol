import { describe, expect, it, vi } from 'vitest'
import { createSoundSampler } from './soundSampler'

/** Like the engine, it fills the same arrays again at each call. */
function createSound() {
  const data = {
    timeDomainLeft: new Uint8Array(4),
    timeDomainRight: new Uint8Array(4),
    frequencyData: new Uint8Array(4),
  }
  let reading = 0
  return vi.fn(() => {
    reading++
    data.timeDomainLeft.fill(reading)
    data.timeDomainRight.fill(reading)
    data.frequencyData.fill(reading)
    return data
  })
}

describe('createSoundSampler', () => {
  it('keeps the sound of each moment since the last picture', () => {
    const sampler = createSoundSampler(createSound())
    for (const time of [0, 17, 33]) sampler.sample(time)

    const levels = sampler
      .take()
      .map(({ analysisData }) => analysisData?.timeDomainLeft[0])
    expect(levels).toEqual([1, 2, 3])
    expect(sampler.take()).toEqual([])
  })

  it.each([60, 75, 120, 144])(
    'reads the sound about 60 times per second at %i Hz',
    (hz) => {
      const readSound = createSound()
      const sampler = createSoundSampler(readSound)
      for (let i = 0; i < hz * 10; i++) sampler.sample((i * 1000) / hz)

      expect(readSound.mock.calls.length).toBeGreaterThanOrEqual(600)
      expect(readSound.mock.calls.length).toBeLessThanOrEqual(750)
    }
  )

  it('counts the time between the samples in ticks, also after a delay', () => {
    const sampler = createSoundSampler(createSound())
    for (const time of [500, 517, 900, 1500]) sampler.sample(time)

    const ticks = sampler.take().map((sound) => sound.ticks)
    expect(ticks[0]).toBe(0)
    expect(ticks.reduce((sum, value) => sum + value)).toBeCloseTo(60, 10)
  })

  it('takes one sample for all canvases, and none from the past', () => {
    const readSound = createSound()
    const sampler = createSoundSampler(readSound)
    for (const time of [100, 100, 95]) sampler.sample(time)
    expect(readSound).toHaveBeenCalledTimes(1)
  })
})
