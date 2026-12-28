import { describe, expect, it } from 'vitest'
import { createProgress } from '@/progress'

/** Draws 100 pictures, one every so many milliseconds. */
function run(isTTY: boolean, pause: number, stopAt = 100): string[] {
  const written: string[] = []
  let time = 0
  const progress = createProgress(
    { isTTY, write: (text) => written.push(text) },
    100,
    () => time
  )
  for (let done = 1; done <= stopAt; done++) {
    time += pause
    progress.show(done)
  }
  progress.end()
  progress.end()
  return written
}

describe('createProgress', () => {
  it('updates one line in a terminal, and ends it once', () => {
    const line = (done: number) => `\r\x1b[K${done} of 100 pictures`
    expect(run(true, 50, 5)).toEqual([line(2), line(4), '\n'])
    expect(run(true, 1)).toEqual([line(100), '\n'])
  })

  it('writes a line every 10 seconds elsewhere, and one at the end', () => {
    expect(run(false, 400)).toEqual([
      '25 of 100 pictures\n',
      '50 of 100 pictures\n',
      '75 of 100 pictures\n',
      '100 of 100 pictures\n',
    ])
    expect(run(false, 1)).toEqual(['100 of 100 pictures\n'])
  })
})
