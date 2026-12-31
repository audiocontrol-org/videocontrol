/** A review with a scrap that guests see and one that they do not, for tests. */
import type { Review, Scrap } from '@/view'
import { EMPTY } from '@/view.fakes'

const film = (id: string, seen: Scrap['seen']): Scrap => ({
  ...{ id, name: `About ${id}`, note: undefined, seen, fate: undefined },
  is: {
    ...{ type: 'film', length: 3, file: `scrap-${id}.mp4` },
    still: `scrap-${id}.still.jpg`,
  },
})
const group = (name: string, ...scraps: Scrap[]) => ({
  ...{ name, at: '2027-01-02', says: undefined, scraps },
})
const byDirector = { by: 'director' } as const

/** The files of these scraps. */
export const SHOWN = ['scrap-boat.mp4', 'scrap-boat.still.jpg']
export const HIDDEN = ['scrap-secret.mp4', 'scrap-secret.still.jpg']

export const WITH_SCRAPS: Review = {
  ...EMPTY,
  scrapbook: [
    group('Private', film('hush', undefined)),
    group('Boats', film('boat', byDirector), film('secret', undefined), {
      ...{ id: 'lost', name: 'Lost', note: undefined, seen: byDirector },
      fate: undefined,
      is: { type: 'missing', path: 'review/scrapbook/lost.mp4' },
    }),
  ],
}
