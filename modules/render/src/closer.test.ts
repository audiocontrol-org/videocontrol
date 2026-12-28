import { describe, expect, it, vi } from 'vitest'
import { createCloser } from '@/closer'

function setup() {
  const closed: string[] = []
  const closer = createCloser()
  closer.add(async () => void closed.push('first'))
  closer.add(async () => {
    closed.push('second')
    throw new Error('stuck')
  })
  return { closed, closer }
}

describe('createCloser', () => {
  it('closes everything once, the last first, and then gives the error', async () => {
    const { closed, closer } = setup()
    await expect(closer.close()).rejects.toThrow('stuck')
    await expect(closer.close()).rejects.toThrow('stuck')
    expect(closed).toEqual(['second', 'first'])
  })

  it('closes at once what comes when all is closed', async () => {
    const { closed, closer } = setup()
    await closer.abandon()
    closer.add(async () => void closed.push('late'))
    await closer.abandon()
    expect(closed).toEqual(['second', 'first', 'late'])
  })

  it('leaves no error without an owner when a late thing cannot be closed', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    try {
      const { closer } = setup()
      await expect(closer.close()).rejects.toThrow('stuck')
      closer.add(() => Promise.reject(new Error('late')))
      await new Promise((done) => setTimeout(done))
      expect(unhandled).not.toHaveBeenCalled()
      await expect(closer.close()).rejects.toThrow('stuck')
    } finally {
      process.off('unhandledRejection', unhandled)
    }
  })

  it('keeps errors to itself after another error, then and later', async () => {
    const { closed, closer } = setup()
    await closer.abandon()
    await closer.close()
    expect(closed).toEqual(['second', 'first'])
  })
})
