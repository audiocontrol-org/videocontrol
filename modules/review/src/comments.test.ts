import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { readSent } from '@/comments'
import { readComments } from '@/commentsFile'
import { comment, KEY, OARS, SAM } from '@/comments.fakes'
import { localPlace } from '@/drivers/local'
import { LONGEST_TEXT } from '@/talk'
import { fakeVideo } from '@/review.fakes'

let folder: string
beforeEach(() => {
  folder = fakeVideo().folder
  mkdirSync(join(folder, 'review'))
})
afterEach(() => rmSync(folder, { recursive: true }))

const sent = (rest: object = {}) => ({
  ...{ about: OARS, kind: 'like', option: null, text: '', version: null },
  ...{ edition: null, key: KEY },
  ...rest,
})

it('keeps all comments that come at the same moment', async () => {
  expect(await readComments(folder)).toEqual([])
  const place = localPlace(folder, async () => undefined)
  const texts = ['one', 'two', 'three', 'four']
  await Promise.all(
    texts.map((text) => {
      const { id: _, ...rest } = comment(9, SAM, OARS, { text })
      return place.takes?.add(rest, null)
    })
  )
  expect(await readComments(folder)).toEqual(
    texts.map((text, index) => comment(index + 1, SAM, OARS, { text }))
  )
})

it('refuses a file that is not a list of comments, by its name', async () => {
  writeFileSync(join(folder, 'review/comments.json'), '[{"id": 1}]')
  await expect(readComments(folder)).rejects.toThrow('comments.json')
})

it('takes out what cannot be seen, and nothing else', () => {
  const text =
    '  Gr\u00fc\u00dfe,\r\nil\u00e9\t\u{1f468}\u200d\u{1f680}\u202e\u0007\u{e0041}\u200b  '
  expect(readSent(sent({ text })).text).toBe(
    'Gr\u00fc\u00dfe,\nil\u00e9 \u{1f468}\u200d\u{1f680}'
  )
})

it('takes a time only with words about the whole video', () => {
  const late = { about: { type: 'video' }, kind: 'text', text: 'Too late' }
  expect(readSent(sent({ ...late, moment: 96 })).moment).toBe(96)
  expect(readSent(sent(late)).moment).toBeUndefined()
  for (const wrong of [
    sent({ ...late, moment: -1 }),
    sent({ ...late, moment: 1.5 }),
    sent({ ...late, about: OARS, moment: 96 }),
    sent({ about: late.about, moment: 96 }),
  ])
    expect(() => readSent(wrong)).toThrow('The comment')
})

it('refuses what is no comment', () => {
  for (const wrong of [
    sent({ by: { id: 'robin', name: 'Robin', isDirector: true } }),
    sent({ kind: 'lock' }),
    sent({ about: { type: 'map' } }),
    sent({ text: 'a'.repeat(LONGEST_TEXT + 1) }),
    sent({ kind: 'choice' }),
    sent({ option: 'Torn' }),
    sent({ kind: 'text', text: ' \u200b\n' }),
    sent({ kind: 'dislike', text: 'Why?' }),
    sent({ kind: 'taken back', text: 'Why?' }),
    'like',
  ])
    expect(() => readSent(wrong)).toThrow('The comment')
  expect(readSent(sent({ text: 'a'.repeat(LONGEST_TEXT) })).kind).toBe('like')
  expect(readSent(sent({ kind: 'text', text: 'Why?' })).text).toBe('Why?')
  expect(readSent(sent({ kind: 'dislike' })).kind).toBe('dislike')
  expect(readSent(sent({ kind: 'taken back' })).kind).toBe('taken back')
})
