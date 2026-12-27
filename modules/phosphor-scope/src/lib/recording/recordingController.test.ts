import { deferred, settle } from '@videocontrol/video-core/test'
import { describe, expect, it } from 'vitest'
import { createDestination, setup } from './recordingController.fakes'
import type { PlayableCheck } from './recordingController'

describe('recording controller', () => {
  it('goes idle, starting, recording, finalizing, idle and saves once', async () => {
    const t = setup()

    await t.controller.start()
    t.controller.stop()
    t.complete()
    await settle()

    expect(t.phases).toEqual([
      'idle',
      'starting',
      'recording',
      'finalizing',
      'idle',
    ])
    expect(t.recorder.setFormat).toHaveBeenCalledWith('square')
    expect(t.deps.save).toHaveBeenCalledTimes(1)
    expect(t.deps.save).toHaveBeenCalledWith(t.blob, 'recording.mp4')
    expect(t.errors).toEqual([])
  })

  it('says that a WebM file is not for Instagram, at the start and once saved', async () => {
    const t = setup('webm')
    const warning = expect.stringMatching(/file is WebM.*Instagram/)

    await t.controller.start()
    expect(t.phases.at(-1)).toBe('recording')
    expect(t.notices).toEqual([warning])

    t.controller.stop()
    t.complete()
    await settle()
    expect(t.notices).toEqual([warning, warning])
    expect(t.errors).toEqual([])
  })

  it('says nothing about an MP4 file', async () => {
    const t = setup('mp4')

    await t.controller.start()
    t.controller.stop()
    t.complete()
    await settle()

    expect(t.deps.save).toHaveBeenCalledTimes(1)
    expect(t.notices).toEqual([])
  })

  it('stays finalizing until the file has been checked', async () => {
    const t = setup()
    const check = deferred<PlayableCheck>()
    t.deps.checkPlayable.mockReturnValue(check.promise)

    await t.controller.start()
    t.controller.stop()
    t.complete()
    await settle()
    expect(t.phases.at(-1)).toBe('finalizing')
    expect(t.deps.save).not.toHaveBeenCalled()

    check.resolve('playable')
    await settle()
    expect(t.phases.at(-1)).toBe('idle')
    expect(t.deps.save).toHaveBeenCalledTimes(1)
  })

  it('records the stream of the destination that is played into', async () => {
    const t = setup()
    const destination = createDestination()
    t.engine.createMediaStreamDestination.mockReturnValue(destination)

    await t.controller.start()

    expect(t.recorder.start.mock.calls[0][0]).toBe(destination.stream)
    expect(t.engine.playForRecording.mock.calls[0][0]).toBe(destination)
  })

  it('reports the elapsed time, starting from zero', async () => {
    const t = setup()

    await t.controller.start()
    t.emitElapsed(1)

    expect(t.deps.onElapsed.mock.calls).toEqual([[0], [1]])
  })

  describe('starting', () => {
    it('a rejected audio resume reports the error and acquires nothing', async () => {
      const t = setup()
      t.engine.resume.mockRejectedValue(new Error('context is suspended'))

      await t.controller.start()

      expect(t.errors).toHaveLength(1)
      expect(t.errors[0]).toContain('context is suspended')
      expect(t.engine.createMediaStreamDestination).not.toHaveBeenCalled()
      expect(t.recorder.start).not.toHaveBeenCalled()
      expect(t.phases).toEqual(['idle', 'starting', 'idle'])
    })

    it('stopping while audio is still starting cancels', async () => {
      const t = setup()
      const resume = deferred()
      t.engine.resume.mockReturnValue(resume.promise)

      t.controller.toggle()
      expect(t.phases.at(-1)).toBe('starting')
      t.controller.toggle()
      expect(t.phases.at(-1)).toBe('idle')

      resume.resolve()
      await settle()
      expect(t.engine.createMediaStreamDestination).not.toHaveBeenCalled()
      expect(t.recorder.start).not.toHaveBeenCalled()
      expect(t.phases).toEqual(['idle', 'starting', 'idle'])
      expect(t.errors).toEqual([])
    })

    it('reports nothing if audio fails to start after cancelling', async () => {
      const t = setup()
      const resume = deferred()
      t.engine.resume.mockReturnValue(resume.promise)

      t.controller.toggle()
      t.controller.toggle()
      resume.reject(new Error('blocked'))
      await settle()

      expect(t.errors).toEqual([])
      expect(t.phases).toEqual(['idle', 'starting', 'idle'])
    })

    it('a cancelled start does not affect the one after it', async () => {
      const t = setup()
      const first = deferred()
      const second = deferred()
      t.engine.resume
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise)

      t.controller.toggle()
      t.controller.toggle()
      t.controller.toggle()
      first.resolve()
      await settle()
      expect(t.phases.at(-1)).toBe('starting')
      expect(t.recorder.start).not.toHaveBeenCalled()

      second.resolve()
      await settle()
      expect(t.phases.at(-1)).toBe('recording')
      expect(t.recorder.start).toHaveBeenCalledTimes(1)
    })

    it.each<[string, (t: ReturnType<typeof setup>) => void]>([
      [
        'a playback state change',
        (t) =>
          t.engine.playForRecording.mockImplementation(() => {
            t.controller.stop()
            return t.stopPlayback
          }),
      ],
      [
        'the elapsed time',
        (t) => t.deps.onElapsed.mockImplementation(() => t.controller.stop()),
      ],
    ])(
      'a stop that arrives inside the start block ends the recording, from %s',
      async (_name, stopDuringStart) => {
        const t = setup()
        stopDuringStart(t)

        await t.controller.start()

        expect(t.phases).toEqual(['idle', 'starting', 'idle'])
        expect(t.recorder.cancel).toHaveBeenCalledTimes(1)
        expect(t.stopPlayback).toHaveBeenCalledTimes(1)
        expect(t.stateListenerCount()).toBe(0)
        expect(t.frames.size).toBe(0)
        expect(t.errors).toEqual([])
      }
    )

    it('a second start while starting is ignored', async () => {
      const t = setup()

      await Promise.all([t.controller.start(), t.controller.start()])

      expect(t.recorder.start).toHaveBeenCalledTimes(1)
      expect(t.engine.playForRecording).toHaveBeenCalledTimes(1)
      expect(t.phases).toEqual(['idle', 'starting', 'recording'])
      expect(t.errors).toEqual([])
    })

    it('reports a missing audio destination', async () => {
      const t = setup()
      t.engine.createMediaStreamDestination.mockReturnValue(null)

      await t.controller.start()

      expect(t.errors).toHaveLength(1)
      expect(t.errors[0]).toContain('no audio is loaded')
      expect(t.recorder.start).not.toHaveBeenCalled()
      expect(t.phases.at(-1)).toBe('idle')
    })

    it('if playback cannot start, cancels the recorder and reports the error', async () => {
      const t = setup()
      t.engine.playForRecording.mockImplementation(() => {
        throw new Error('nothing to play')
      })

      await t.controller.start()
      await settle()

      expect(t.recorder.cancel).toHaveBeenCalledTimes(1)
      expect(t.errors).toHaveLength(1)
      expect(t.errors[0]).toContain('nothing to play')
      expect(t.phases).toEqual(['idle', 'starting', 'idle'])
      expect(t.deps.save).not.toHaveBeenCalled()
      expect(t.deps.requestFrame).not.toHaveBeenCalled()
      expect(t.stateListenerCount()).toBe(0)
    })

    it('if the recorder cannot start, playback never starts', async () => {
      const t = setup()
      // Like the recorder, a real start failure both emits and throws
      t.recorder.start.mockImplementation(() => {
        t.emitRecorderError('no codec')
        throw new Error('no codec')
      })

      await t.controller.start()

      expect(t.engine.playForRecording).not.toHaveBeenCalled()
      expect(t.errors).toHaveLength(1)
      expect(t.errors[0]).toContain('no codec')
      expect(t.phases).toEqual(['idle', 'starting', 'idle'])
    })
  })

  describe('ending', () => {
    it('stopping twice is harmless', async () => {
      const t = setup()

      await t.controller.start()
      t.controller.stop()
      t.controller.stop()
      t.complete()
      await settle()
      t.controller.stop()

      expect(t.recorder.stop).toHaveBeenCalledTimes(1)
      expect(t.stopPlayback).toHaveBeenCalledTimes(1)
      expect(t.deps.save).toHaveBeenCalledTimes(1)
      expect(t.phases.at(-1)).toBe('idle')
    })

    it('stops when playback ends naturally', async () => {
      const t = setup()

      await t.controller.start()
      t.emitPlaying(false)

      expect(t.recorder.stop).toHaveBeenCalledTimes(1)
      expect(t.phases.at(-1)).toBe('finalizing')
    })

    it('stops when playback is paused, stopped or replaced by another file', async () => {
      const t = setup()

      await t.controller.start()
      // Seeking and loading emit a stopped state, then may play again
      t.emitPlaying(false)
      t.emitPlaying(true)
      t.emitPlaying(false)

      expect(t.recorder.stop).toHaveBeenCalledTimes(1)
      expect(t.phases.at(-1)).toBe('finalizing')
    })

    it('keeps recording while playback continues', async () => {
      const t = setup()

      await t.controller.start()
      t.emitPlaying(true)

      expect(t.recorder.stop).not.toHaveBeenCalled()
      expect(t.phases.at(-1)).toBe('recording')
    })

    it.each<[string, (t: ReturnType<typeof setup>) => void]>([
      ['a natural end', (t) => t.emitPlaying(false)],
      ['a manual stop', (t) => t.controller.stop()],
      ['a recorder error', (t) => t.emitRecorderError('encoder failed')],
    ])('removes its engine listener after %s', async (_name, end) => {
      const t = setup()

      await t.controller.start()
      expect(t.stateListenerCount()).toBe(1)
      end(t)

      expect(t.stateListenerCount()).toBe(0)
    })

    it('a recorder error ends playback and returns to idle', async () => {
      const t = setup()

      await t.controller.start()
      t.emitRecorderError('encoder failed')

      expect(t.stopPlayback).toHaveBeenCalledTimes(1)
      expect(t.frames.size).toBe(0)
      expect(t.phases.at(-1)).toBe('idle')
      expect(t.errors).toHaveLength(1)
      expect(t.errors[0]).toContain('encoder failed')
    })

    it('a recorder error while finalizing returns to idle', async () => {
      const t = setup()

      await t.controller.start()
      t.controller.stop()
      t.emitRecorderError('Recording produced no data')

      expect(t.phases.at(-1)).toBe('idle')
      expect(t.errors).toHaveLength(1)
      expect(t.deps.save).not.toHaveBeenCalled()
    })

    it('an unplayable file is reported, not saved', async () => {
      const t = setup()
      t.deps.checkPlayable.mockResolvedValue('empty')

      await t.controller.start()
      t.controller.stop()
      t.complete()
      await settle()

      expect(t.errors).toEqual(['Recording was too short to contain any video'])
      expect(t.deps.save).not.toHaveBeenCalled()
      expect(t.phases.at(-1)).toBe('idle')
    })

    it('a file that could not be checked in time is saved with a notice', async () => {
      const t = setup()
      t.deps.checkPlayable.mockResolvedValue('unverified')

      await t.controller.start()
      t.controller.stop()
      t.complete()
      await settle()

      expect(t.deps.save).toHaveBeenCalledTimes(1)
      expect(t.notices).toHaveLength(1)
      expect(t.notices[0]).toContain('could not be checked')
      expect(t.errors).toEqual([])
      expect(t.phases.at(-1)).toBe('idle')
    })

    it('a check that fails unexpectedly saves with a notice', async () => {
      const t = setup()
      t.deps.checkPlayable.mockRejectedValue(new Error('no video element'))

      await t.controller.start()
      t.controller.stop()
      t.complete()
      await settle()

      expect(t.deps.save).toHaveBeenCalledTimes(1)
      expect(t.notices).toHaveLength(1)
      expect(t.errors).toEqual([])
    })

    it('a recording that completes by itself is saved once and released', async () => {
      const t = setup()

      await t.controller.start()
      t.complete()
      await settle()

      expect(t.deps.save).toHaveBeenCalledTimes(1)
      expect(t.stopPlayback).toHaveBeenCalledTimes(1)
      expect(t.stateListenerCount()).toBe(0)
      expect(t.frames.size).toBe(0)
      expect(t.phases).toEqual([
        'idle',
        'starting',
        'recording',
        'finalizing',
        'idle',
      ])
    })

    it('reports a file that cannot be saved', async () => {
      const t = setup()
      t.deps.save.mockImplementation(() => {
        throw new Error('disk trouble')
      })

      await t.controller.start()
      t.controller.stop()
      t.complete()
      await settle()

      expect(t.errors).toHaveLength(1)
      expect(t.errors[0]).toContain('disk trouble')
      expect(t.phases.at(-1)).toBe('idle')
    })

    it('toggle while finalizing reports an error and starts nothing', async () => {
      const t = setup()

      await t.controller.start()
      t.controller.toggle()
      t.controller.toggle()
      await settle()

      expect(t.errors).toHaveLength(1)
      expect(t.errors[0]).toContain('still being saved')
      expect(t.engine.resume).toHaveBeenCalledTimes(1)
      expect(t.recorder.start).toHaveBeenCalledTimes(1)
      expect(t.phases.at(-1)).toBe('finalizing')
    })
  })
})
