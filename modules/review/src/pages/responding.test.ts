import { expect, it } from 'vitest'
import { momentOf } from '@/pages/responding'

const at = (now: number | undefined, version = 'two') => ({
  ...{ now, version },
  goTo: () => undefined,
})

it('knows the time that a comment is about', () => {
  // An empty line goes on with the video
  expect(momentOf({ text: '' }, at(61))).toBe(61)
  expect(momentOf({ text: '' }, at(undefined))).toBeUndefined()
  const begun = { text: 'Late', moment: 61, version: 'two' }
  expect(momentOf(begun, at(70))).toBe(61)
  expect(momentOf(begun, at(undefined))).toBe(61)
  // Left out, also while nothing is written
  expect(momentOf({ text: '', moment: null }, at(70))).toBeNull()
  expect(momentOf({ text: 'Late', moment: null }, at(70))).toBeNull()
})

it('makes up no time for words that have none', () => {
  // Begun before the video, or kept from before there were times
  expect(momentOf({ text: 'All of it' }, at(61))).toBeNull()
  expect(momentOf({ text: 'All of it' }, at(undefined))).toBeUndefined()
  expect(momentOf({ text: 'All of it' }, undefined)).toBeUndefined()
  // Of a version that is not shown any more
  const begun = { text: 'Late', moment: 61, version: 'one' }
  expect(momentOf(begun, at(70))).toBeNull()
})
