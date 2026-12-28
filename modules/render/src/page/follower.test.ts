import { describe, expect, it } from 'vitest'
import { createFollower } from '@/page/follower'

/** Pictures that are finished only when a test says so. */
function setUp() {
  const state = { due: 0, now: 0 }
  const leads: number[] = []
  const log: string[] = []
  const errors: unknown[] = []
  let finish: (() => void) | undefined
  const follower = createFollower({
    due(later) {
      leads.push(later)
      return state.due
    },
    now: () => state.now,
    draw(frame) {
      if (frame === 13) throw new Error('unlucky')
      log.push(`draw ${frame}`)
    },
    finished: () => new Promise<void>((done) => (finish = done)),
    onShown: (frame) => void log.push(`shown ${frame}`),
    onError: (error) => void errors.push(error),
  })
  return {
    state,
    log,
    errors,
    leads,
    follower,
    async finish() {
      if (!finish) throw new Error('No picture is being drawn')
      finish()
      finish = undefined
      await new Promise((done) => setTimeout(done))
    },
  }
}

describe('createFollower', () => {
  it('draws one picture at a time, and then the one that is due', async () => {
    const { state, log, follower, finish } = setUp()
    follower.follow()
    state.due = 1
    follower.follow()
    state.due = 5
    follower.follow()
    expect(log).toEqual(['draw 0'])
    await finish()
    expect(log).toEqual(['draw 0', 'shown 0', 'draw 5'])
    await finish()
    follower.follow()
    expect(log).toEqual(['draw 0', 'shown 0', 'draw 5', 'shown 5'])
  })

  it('looks ahead by the quickest of the last three pictures', async () => {
    const { state, leads, follower, finish } = setUp()
    for (const milliseconds of [900, 150, 120, 180, 160, 200]) {
      state.due++
      follower.follow()
      state.now += milliseconds
      await finish()
    }
    // Asked before and after each picture
    expect(leads.filter((_lead, i) => i % 2 === 1)).toEqual([
      0, 0, 0.12, 0.12, 0.12, 0.16,
    ])
  })

  it('stops for good at an error', async () => {
    const { state, log, errors, follower } = setUp()
    state.due = 13
    follower.follow()
    await Promise.resolve()
    expect(errors).toEqual([new Error('unlucky')])
    state.due = 14
    follower.follow()
    expect(log).toEqual([])
    expect(errors).toHaveLength(1)
  })
})
