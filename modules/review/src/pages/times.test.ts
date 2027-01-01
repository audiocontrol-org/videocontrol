import { describe, expect, it } from 'vitest'
import { clock } from '@/film/clock'
import { latestAt, placeIn, shareAt, startIn, videoText } from '@/pages/times'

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
  })

  it('lead to the beginning of a part, as far as the video shows it', () => {
    const start = (from: number, to: number) => startIn(video, { from, to })
    expect(start(70, 80)).toBe(70)
    expect(start(50, 70)).toBe(60)
    expect(start(80, 100)).toBe(80)
    expect([start(50, 60), start(90, 100)]).toEqual([undefined, undefined])
  })

  it('stand in the right scene, also if there are gaps between them', () => {
    const scenes = [
      { from: 5, to: 10 },
      { from: 20, to: 35 },
    ]
    const at = (time: number) => shareAt(scenes, time)
    expect([0, 5, 7.5, 10, 15, 20, 27.5, 35, 50].map(at)).toEqual([
      ...[0, 0, 0.125, 0.25, 0.25, 0.25, 0.625, 1, 1],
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
    expect(videoText({ video: undefined, length: 210 })).toContain('no video')
    expect(videoText({ video, length: 210 })).toBe('1:00 to 1:30, of 3:30.')
    const start = { ...video, from: 0 }
    expect(videoText({ video: start, length: 210 })).toContain('first 1:30')
    expect(videoText({ video: start, length: 90 })).toBe('All of it, 1:30.')
  })
})
