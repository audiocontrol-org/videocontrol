import { describe, expect, it } from 'vitest'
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
    const closing = closer.abandon()
    closer.add(async () => void closed.push('late'))
    await closer.abandon()
    await closing
    expect(closed).toEqual(['second', 'first', 'late'])
  })

  it('keeps errors to itself after another error, then and later', async () => {
    const { closed, closer } = setup()
    await closer.abandon()
    await closer.close()
    expect(closed).toEqual(['second', 'first'])
  })
})
