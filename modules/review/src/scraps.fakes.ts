/** A review with a scrap that all see and some that the director keeps, for tests. */
import type { Review, Scrap } from '@/view'
import { EMPTY } from '@/view.fakes'

const film = (id: string, isKept = false): Scrap => ({
  ...{ id, name: `About ${id}`, note: undefined, isKept, namedIn: undefined },
  fate: undefined,
  is: {
    ...{ type: 'film', length: 3, file: `scrap-${id}.mp4` },
    still: `scrap-${id}.still.jpg`,
  },
})
const group = (name: string, ...scraps: Scrap[]) => ({
  ...{ name, at: '2027-01-02', says: undefined, scraps },
})

/** The files of these scraps. */
export const SHOWN = ['scrap-boat.mp4', 'scrap-boat.still.jpg']
export const HIDDEN = ['scrap-secret.mp4', 'scrap-secret.still.jpg']

export const WITH_SCRAPS: Review = {
  ...EMPTY,
  scrapbook: [
    group('Private', film('hush', true)),
    group('Boats', film('boat'), film('secret', true), {
      ...{ id: 'lost', name: 'Lost', note: undefined, isKept: false },
      ...{ namedIn: undefined, fate: undefined },
      is: { type: 'missing', path: 'review/scrapbook/lost.mp4' },
    }),
  ],
}
