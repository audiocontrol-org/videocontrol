import { describe, expect, it } from 'vitest'
import { clock, latestAt, placeIn, shows, videoText } from '@/pages/times'

const video = { from: 60, to: 90, version: 'aaaaaaaaaaaa' }

describe('times of the song', () => {
  it('are written as people say them', () => {
    expect([0, 9.99, 65, 600].map(clock)).toEqual([
      ...['0:00', '0:09', '1:05', '10:00'],
    ])
  })

  it('lead to the right place in a video of a part', () => {
    expect(placeIn(video, 68)).toBeCloseTo(8, 1)
    expect(placeIn(video, 68)).toBeGreaterThan(8)
    expect(placeIn(video, 10)).toBeLessThan(0.1)
    expect([59, 60, 89, 90].map((time) => shows(video, time))).toEqual([
      ...[false, true, true, false],
    ])
  })

  it('lead to the shot that has begun last', () => {
    const shots = [{ from: 60 }, { from: 68 }, { from: 82 }]
    const at = (time: number) => latestAt(shots, time)?.from
    expect([10, 60, 67.9, 68, 200].map(at)).toEqual([60, 60, 60, 68, 82])
    expect(latestAt([], 5)).toBeUndefined()
  })
})

describe('videoText', () => {
  it('says which part of the song is there', () => {
    expect(videoText({ video: undefined, length: 210 })).toContain('No video')
    expect(videoText({ video, length: 210 })).toBe('1:00 to 1:30, of 3:30.')
    const start = { ...video, from: 0 }
    expect(videoText({ video: start, length: 210 })).toContain('first 1:30')
    expect(videoText({ video: start, length: 90 })).toBe('All of it, 1:30.')
  })
})
