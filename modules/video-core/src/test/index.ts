// Fakes shared by the tests of video-core and phosphor-scope. They are not part
// of the package: publishConfig leaves them out.

export { createAudioFile, stubAudioContext } from './audio.fakes'
export type { FakeAudioContext, FakeSource } from './audio.fakes'
export { deferred, settle } from './promises'
export { stubMediaRecorder } from './mediaRecorder.fakes'
export type { FakeMediaRecorder } from './mediaRecorder.fakes'
