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
