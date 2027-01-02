import { expect, it } from 'vitest'
import { itemsOf, pagesFor } from '@/pages/contents'
import type { Shown } from '@/view'
import { EMPTY } from '@/view.fakes'

const shown: Shown = {
  ...EMPTY,
  ...{ comments: [], hidden: [], pressed: [] },
  me: {
    id: 'mika',
    name: 'Mika',
    isDirector: false,
    mayWrite: false,
    isLoggedIn: true,
  },
  documents: [
    { name: 'The brief', note: 'A draft', text: 'A calm song.' },
    { name: 'The words', note: undefined, text: 'La la la.' },
  ],
}

it('names each document, before what may still be empty', () => {
  const items = itemsOf('foundations', shown)
  expect(items.slice(0, 4).map(({ id, label }) => [id, label])).toEqual([
    ['documents', 'Documents'],
    ['document-1', 'The brief'],
    ['document-2', 'The words'],
    ['locked', 'What is locked'],
  ])
})

it('has a link of its own for the story, once there is one', () => {
  const labels = (review: Shown) => pagesFor(review).map(({ label }) => label)
  expect(labels(shown)).not.toContain('The story')
  expect(labels({ ...shown, story: 'They fall.' }).slice(0, 2)).toEqual([
    'Review',
    'The story',
  ])
})
