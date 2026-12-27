import { settle } from '@videocontrol/video-core/test'
import { describe, expect, it, vi } from 'vitest'
import { setup } from './recordingController.fakes'

describe('recording controller frames', () => {
  it('draws the first frame at the start, and every frame until the recording ends', async () => {
    const t = setup()

    await t.controller.start()
    t.runFrame(10)
    t.runFrame(20)
    expect(t.drawFrame.mock.calls).toEqual([[5], [10], [20]])

    t.controller.stop()
    expect(t.frames.size).toBe(0)
  })

  it('uses a new frame drawer for each recording', async () => {
    const t = setup()
    const first = vi.fn()
    const second = vi.fn()
    t.deps.createFrameDrawer
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(second)

    await t.controller.start()
    t.runFrame(10)
    t.controller.stop()
    t.complete()
    await settle()
    await t.controller.start()
    t.runFrame(20)

    expect(first.mock.calls).toEqual([[5], [10]])
    expect(second.mock.calls).toEqual([[5], [20]])
  })

  it('a drawing failure during recording saves what exists, with a notice', async () => {
    const t = setup()

    await t.controller.start()
    t.runFrame(10)
    t.drawFrame.mockImplementation(() => {
      throw new Error('canvas lost')
    })
    t.runFrame(20)

    expect(t.recorder.stop).toHaveBeenCalledTimes(1)
    expect(t.recorder.cancel).not.toHaveBeenCalled()
    expect(t.stopPlayback).toHaveBeenCalledTimes(1)
    expect(t.frames.size).toBe(0)
    expect(t.stateListenerCount()).toBe(0)
    expect(t.phases.at(-1)).toBe('finalizing')

    t.complete()
    await settle()
    expect(t.deps.save).toHaveBeenCalledTimes(1)
    expect(t.notices).toHaveLength(1)
    expect(t.notices[0]).toContain('canvas lost')
    expect(t.errors).toEqual([])
    expect(t.phases.at(-1)).toBe('idle')
  })

  it('a drawing failure that leaves no video says why', async () => {
    const t = setup()
    t.deps.checkPlayable.mockResolvedValue('empty')

    await t.controller.start()
    t.drawFrame.mockImplementation(() => {
      throw new Error('canvas lost')
    })
    t.runFrame(10)
    t.complete()
    await settle()

    expect(t.deps.save).not.toHaveBeenCalled()
    expect(t.notices).toEqual([])
    expect(t.errors).toHaveLength(1)
    expect(t.errors[0]).toContain('canvas lost')
  })

  it('a drawing failure is not mentioned for the next recording', async () => {
    const t = setup()

    await t.controller.start()
    t.drawFrame.mockImplementationOnce(() => {
      throw new Error('canvas lost')
    })
    t.runFrame(10)
    t.complete()
    await settle()
    await t.controller.start()
    t.controller.stop()
    t.complete()
    await settle()

    expect(t.deps.save).toHaveBeenCalledTimes(2)
    expect(t.notices).toHaveLength(1)
  })

  it('says when the picture stood still, at once and with the saved file', async () => {
    const t = setup()

    await t.controller.start()
    t.runFrame(30_005)
    const standstill = 'stood still from 00:00 to 00:30,'
    expect(t.notices).toEqual([expect.stringContaining(standstill)])

    t.runFrame(30_040)
    t.controller.stop()
    t.complete()
    await settle()
    expect(t.notices).toHaveLength(2)
    expect(t.notices[1]).toContain(standstill)
  })

  it('notices a standstill that lasts until the recording ends', async () => {
    const t = setup()

    await t.controller.start()
    t.runFrame(10)
    t.deps.now.mockReturnValue(65_005)
    t.controller.stop()
    t.complete()
    await settle()

    expect(t.notices.at(-1)).toContain('stood still from 00:00 to 01:05,')
  })

  it('describes one picture per second as one standstill', async () => {
    const t = setup()

    await t.controller.start()
    for (const time of [1005, 2005, 3005, 3040, 9005]) t.runFrame(time)

    expect(t.notices.at(-1)).toContain(
      'stood still from 00:00 to 00:03 and from 00:03 to 00:09,'
    )
  })

  it.each(['before', 'during'])(
    'asks to keep the tab visible if hidden drawing fails %s the recording',
    async (moment) => {
      const t = setup()
      if (moment === 'before') t.controller.warnToStayVisible()
      expect(t.notices).toEqual([])

      await t.controller.start()
      if (moment === 'during') t.controller.warnToStayVisible()
      expect(t.notices).toEqual([
        expect.stringContaining('Keep this tab visible while it records'),
      ])
    }
  )

  it('says nothing about short delays, or about an earlier recording', async () => {
    const t = setup()

    await t.controller.start()
    t.runFrame(2000)
    t.controller.stop()
    t.complete()
    await settle()
    const earlier = t.notices.length
    expect(earlier).toBeGreaterThan(0)

    await t.controller.start()
    t.runFrame(400)
    t.controller.stop()
    t.complete()
    await settle()
    expect(t.notices).toHaveLength(earlier)
  })

  it('does not start if the first frame cannot be drawn', async () => {
    const t = setup()
    t.drawFrame.mockImplementation(() => {
      throw new Error('canvas lost')
    })

    await t.controller.start()

    expect(t.errors).toEqual(['Could not start recording: canvas lost'])
    expect(t.engine.playForRecording).not.toHaveBeenCalled()
    expect(t.phases.at(-1)).toBe('idle')
  })
})
