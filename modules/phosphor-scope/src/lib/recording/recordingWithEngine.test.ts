import { AudioEngine } from '@videocontrol/video-core'
import { expect, it } from 'vitest'
import { stubAudioContext } from '@/test/fakeAudioContext'
import { createRecordingController } from './recordingController'
import { deferred, settle, setup } from './recordingController.fakes'

it('a recording ends when a file that was still decoding replaces the audio', async () => {
  const context = stubAudioContext()
  const engine = new AudioEngine()
  await engine.loadFile(new File(['data'], 'first.wav'))

  const { deps, recorder, phases } = setup()
  const controller = createRecordingController({ ...deps, engine })
  const decoding = deferred<{ duration: number }>()
  context.decodeAudioData.mockReturnValueOnce(decoding.promise)

  const loading = engine.loadFile(new File(['data'], 'second.wav'))
  await controller.start()
  await settle()
  expect(phases.at(-1)).toBe('recording')

  decoding.resolve({ duration: 5 })
  await loading

  expect(recorder.stop).toHaveBeenCalledTimes(1)
  expect(phases.at(-1)).toBe('finalizing')
  expect(engine.isPlaying).toBe(false)
  expect(engine.fileName).toBe('second.wav')
})
