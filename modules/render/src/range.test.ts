import { describe, expect, it } from 'vitest'
import { pictureAt, pictureRange } from '@/range'

const SONG = { frameRate: 24, seconds: 600 }

describe('pictureRange', () => {
  it('is the whole animation without times', () => {
    expect(pictureRange(SONG)).toEqual({ first: 0, count: 14400 })
  })

  it('goes to an end of the animation without one of the times', () => {
    expect(pictureRange(SONG, '599')).toEqual({ first: 14376, count: 24 })
    expect(pictureRange(SONG, undefined, '1')).toEqual({ first: 0, count: 24 })
  })

  it('takes in the pictures that are partly in the range', () => {
    expect(pictureRange(SONG, '1.01', '1.99')).toEqual({ first: 24, count: 24 })
    expect(pictureRange(SONG, '1.01', '1.02')).toEqual({ first: 24, count: 1 })
  })

  it('takes in the pictures of times that are copied from the preview', () => {
    expect(pictureRange(SONG, '82.59', '82.63')).toEqual({
      first: 1982,
      count: 2,
    })
  })

  it.each([24, 30])(
    'slips by no picture at any n / %d of 10 minutes',
    (frameRate) => {
      const animation = { frameRate, seconds: 600 }
      const total = 600 * frameRate
      const text = (n: number) => String(n / frameRate)
      const wrong = Array.from({ length: total }, (_value, n) => n).filter(
        (n) => {
          const from = pictureRange(animation, text(n))
          const to = pictureRange(animation, '0', text(n + 1))
          return (
            from.first !== n || from.count !== total - n || to.count !== n + 1
          )
        }
      )
      expect(wrong).toEqual([])
    }
  )

  it.each([
    ['2', '2', '--from must be before --to, not 2 and 2'],
    ['3', '2', '--from must be before --to, not 3 and 2'],
    ['1.02', '1.01', '--from must be before --to'],
    ['-1', '2', '--from must be 0 or more, not -1'],
    [undefined, '-0.5', '--to must be 0 or more, not -0.5'],
    [undefined, '0', '--from must be before --to, not 0 and 0'],
    ['1', '600.01', '--to is 600.01, but the animation is only 600 s long'],
    ['600', undefined, '--from is 600, but the animation is only 600 s long'],
    ['900', undefined, '--from is 900, but the animation is only 600 s long'],
  ])('refuses from %s to %s', (from, to, message) => {
    expect(() => pictureRange(SONG, from, to)).toThrow(message)
  })

  it.each([
    '',
    ' ',
    'a',
    '1:22',
    '82,6',
    '1e2',
    '0x10',
    'Infinity',
    'NaN',
    '.',
  ])('refuses "%s", which is no number of seconds', (text) => {
    const message = `must be a time in seconds, such as 82.6, not "${text}"`
    expect(() => pictureRange(SONG, text)).toThrow(`--from ${message}`)
    expect(() => pictureRange(SONG, '0', text)).toThrow(`--to ${message}`)
    expect(() => pictureAt(SONG, text)).toThrow(`--at ${message}`)
  })
})

describe('pictureAt', () => {
  it('is the picture of the preview', () => {
    expect(pictureAt(SONG, '0')).toBe(0)
    expect(pictureAt(SONG, '82.6')).toBe(1982)
    expect(pictureAt(SONG, '82.59')).toBe(1982)
    expect(pictureAt(SONG, '599.99')).toBe(14399)
  })

  it.each(['600', '600.01', '1000'])(
    'refuses %s and says how long the animation is',
    (at) => {
      expect(() => pictureAt(SONG, at)).toThrow(
        `--at must be before the end of the animation, which is 600 s long, not ${at}`
      )
    }
  )

  it('refuses a time before the start', () => {
    expect(() => pictureAt(SONG, '-0.01')).toThrow('--at must be 0 or more')
  })
})
