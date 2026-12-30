import { beforeEach, describe, expect, it } from 'vitest'
import type { Player } from '@/page/player'
import { createTransport, type Transport } from '@/page/transport'

const ANIMATION = { frameRate: 24, seconds: 8 }

/** A sound that a test moves on by hand. */
function fakePlayer() {
  const state = { heard: 0, on: false, allowed: true, stuck: false }
  const starts: number[] = []
  const player: Player = {
    async play(from) {
      starts.push(from)
      state.heard = from
      state.on = state.allowed
      return state.allowed
    },
    stop: () => void (state.on = false),
    heard: () => state.heard,
    isStuck: () => state.stuck,
  }
  return { player, state, starts }
}

describe('createTransport', () => {
  let fake: ReturnType<typeof fakePlayer>
  let transport: Transport
  beforeEach(() => {
    fake = fakePlayer()
    transport = createTransport(ANIMATION, fake.player)
  })

  it('shows the picture that is due in the sound', async () => {
    expect(transport.picture()).toBe(0)
    await transport.play()
    fake.state.heard = 2.51
    expect(transport.picture()).toBe(60)
    expect(transport.seconds()).toBe(2.51)
  })

  it('knows what is due later, but only while it plays', async () => {
    expect(transport.picture(0.5)).toBe(0)
    await transport.play()
    fake.state.heard = 2.51
    expect(transport.picture(0.5)).toBe(72)
    fake.state.heard = 7.9
    expect(transport.picture(0.5)).toBe(191)
  })

  it('stops where the sound is, and goes on from there', async () => {
    await transport.play()
    fake.state.heard = 2.51
    transport.pause()
    fake.state.heard = 9
    expect(fake.state.on).toBe(false)
    expect(transport.isPlaying()).toBe(false)
    expect(transport.picture()).toBe(60)
    await transport.play()
    expect(fake.starts).toEqual([0, 2.51])
  })

  it('moves by one picture, and stays inside the animation', () => {
    transport.step(-1)
    expect(transport.picture()).toBe(0)
    transport.step(1)
    transport.step(1)
    expect(transport.picture()).toBe(2)
    transport.showPicture(191)
    transport.step(1)
    expect(transport.picture()).toBe(191)
    transport.step(-1)
    expect(transport.picture()).toBe(190)
  })

  it('pauses for a single picture', async () => {
    await transport.play()
    fake.state.heard = 2.51
    transport.step(1)
    expect(transport.isPlaying()).toBe(false)
    expect(fake.state.on).toBe(false)
    expect(transport.picture()).toBe(61)
  })

  it('plays on from another place while it plays', async () => {
    await transport.play()
    fake.state.heard = 2.51
    transport.showPicture(120)
    expect(transport.isPlaying()).toBe(true)
    expect(fake.starts).toEqual([0, 5])
  })

  it('ends on the last picture, and starts again from the beginning', async () => {
    await transport.play()
    fake.state.heard = 7.99
    expect(transport.check()).toBe('playing')
    fake.state.heard = 8.3
    expect(transport.check()).toBe('ended')
    expect(transport.isPlaying()).toBe(false)
    expect(fake.state.on).toBe(false)
    expect(transport.picture()).toBe(191)
    await transport.play()
    expect(fake.starts).toEqual([0, 0])
  })

  it('pauses when the sound no longer moves, as after a sleep', async () => {
    await transport.play()
    fake.state.heard = 3
    fake.state.stuck = true
    expect(transport.check()).toBe('stuck')
    expect(transport.isPlaying()).toBe(false)
    expect(transport.seconds()).toBe(3)
  })

  it('does not play when the browser refuses sound', async () => {
    transport.showPicture(48)
    fake.state.allowed = false
    expect(await transport.play()).toBe('refused')
    expect(transport.isPlaying()).toBe(false)
    expect(transport.picture()).toBe(48)
  })

  it('does not take a late refusal for one of a newer start', async () => {
    fake.state.allowed = false
    const refused = transport.play()
    transport.pause()
    fake.state.allowed = true
    const started = transport.play()
    expect(await refused).toBe('replaced')
    expect(await started).toBe('started')
    expect(transport.isPlaying()).toBe(true)
  })
})
