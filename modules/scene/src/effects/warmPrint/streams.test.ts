import { beforeEach, expect, it, vi } from 'vitest'
import { seededRandom } from '../../random'
import { printAt, printGrain } from './print'

vi.mock('../../random', async (original) => {
  const actual = await original<typeof import('../../random')>()
  return { ...actual, seededRandom: vi.fn(actual.seededRandom) }
})

beforeEach(() => {
  vi.clearAllMocks()
})

it('takes no random numbers that paper takes for the same seed', () => {
  printGrain(1, 1)
  printAt(1, 40, 0.55, 1280, 720)

  const keys = vi.mocked(seededRandom).mock.calls.map(([, first]) => first)
  expect(keys).toHaveLength(2)
  // Paper uses no key, or the number of a sheet, from 0 up
  for (const key of keys) expect(key).toBeLessThan(0)
})
