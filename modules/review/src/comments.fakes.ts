/** Made-up people and what they write, for tests. */
import type { About, Account, Comment } from '@/view'

export const person = (name: string, isDirector = false): Account => ({
  ...{ id: name.toLowerCase(), name },
  ...{ isDirector, mayWrite: true, isLoggedIn: true },
})
export const ROBIN = person('Robin', true)
export const SAM = person('Sam')
export const MIKA = person('Mika')

/** What a page makes for each comment. */
export const KEY = 'a'.repeat(64)

export const OARS: About = { type: 'item', round: 1, item: 'oars' }
export const STORM: About = { type: 'item', round: 1, item: 'storm' }

export const comment = (
  id: number,
  { id: writer, name, isDirector }: Account,
  about: About,
  rest: Partial<Comment> = {}
): Comment => ({
  ...{ id, about, by: { id: writer, name, isDirector } },
  ...{ at: '2027-01-02T10:00:00.000Z' },
  ...{ kind: 'like', option: null, text: '', version: null },
  ...rest,
})
