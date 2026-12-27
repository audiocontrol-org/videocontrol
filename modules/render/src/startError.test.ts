import { describe, expect, it } from 'vitest'
import { startError } from '@/shared/startError'

describe('startError', () => {
  it('says how to install a missing program', () => {
    const missing = Object.assign(new Error('spawn'), { code: 'ENOENT' })
    expect(startError('ffmpeg', missing).message).toContain(
      'ffmpeg is not installed'
    )
  })

  it('keeps the message of another error', () => {
    const denied = Object.assign(new Error('denied'), { code: 'EACCES' })
    expect(startError('ffprobe', denied).message).toBe(
      'Could not run ffprobe: denied'
    )
  })
})
