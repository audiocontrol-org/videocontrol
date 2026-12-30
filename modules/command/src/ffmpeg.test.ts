import { describe, expect, it } from 'vitest'
import { endError } from './ffmpeg'

describe('endError', () => {
  it('says in one line that the disk is full', () => {
    const { message } = endError(
      228,
      '[out#0/mp4] Error writing trailer: No space left on device\nError closing file'
    )
    expect(message).toBe(
      'The disk is full, so ffmpeg could not finish the file'
    )
  })

  it('keeps what ffmpeg says about anything else', () => {
    expect(endError('SIGKILL', 'odd').message).toBe(
      'ffmpeg failed (SIGKILL): odd'
    )
  })
})
