import { expect, it } from 'vitest'
import { placeOfAbout } from '@/pages/places'
import { WITH_SCRAPS } from '@/scraps.fakes'

it('leads to a scrap, also to one that was taken away', () => {
  const placeOf = (scrap: string) =>
    placeOfAbout(WITH_SCRAPS, { type: 'scrap', scrap })
  expect(placeOf('boat')).toEqual({
    ...{ name: 'About boat, in the scrapbook', href: 'scrapbook#scrap-boat' },
    picture: 'scrap-boat.still.jpg',
  })
  expect(placeOf('gone')).toEqual({
    name: '“gone”, which is not in the scrapbook now',
    ...{ href: 'scrapbook', picture: undefined },
  })
})
