import { beforeEach, describe, expect, it } from 'vitest'
import { change, readNow } from '@/editions'
import { sectionOf } from '@/section'
import { changeSite, closeSite, readSite } from '@/site'
import { encode } from '@/store'
import { fakeStore, type FakeStore } from '@/store.fakes'
import { addName, namesIn, videosIn } from '@/videos'
import { belongTo } from '@/whose'

let store: FakeStore
beforeEach(() => {
  store = fakeStore()
})

describe('the section of a video', () => {
  it('gives back what was written into it, and nothing of others', async () => {
    const boat = sectionOf(store, 'boat')
    // The names begin alike
    const other = sectionOf(store, 'boat-2')
    await other.set('people/1', encode('Mika'), null)
    await boat.set('people/1', encode('Sam'), null)
    expect(await boat.list('')).toEqual(['people/1'])
    expect((await boat.get('people/1'))?.value).toEqual(encode('Sam'))
    expect(await store.list('videos/boat/')).toEqual(['videos/boat/people/1'])
    await boat.delete('people/1')
    expect(await boat.list('')).toEqual([])
    expect(await other.list('people/')).toEqual(['people/1'])
  })

  it('never replaces what somebody just wrote', async () => {
    const boat = sectionOf(store, 'boat')
    await boat.set('now', encode(1), null)
    const mark = (await boat.get('now'))?.mark ?? null
    expect(await boat.set('now', encode(2), null)).toBe(false)
    expect(await boat.set('now', encode(3), mark)).toBe(true)
    expect(await boat.set('now', encode(4), mark)).toBe(false)
  })

  it('needs a name that can stand in an address and is free', () => {
    for (const name of [
      ...['', '..', 'a/b', 'Boat', 'a b', '-boat', 'boat.json', '_', '_A'],
      ...['door', 'login', 'logout', 'store', 'a'.repeat(61)],
    ])
      expect(() => sectionOf(store, name)).toThrow('no name')
    for (const name of ['boat', '2', 'paper-boat', '_trial-a'])
      expect(() => sectionOf(store, name)).not.toThrow()
  })
})

describe('the place', () => {
  it('changes only for who has seen the newest state', async () => {
    expect(await readSite(store)).toBeUndefined()
    const site = { gate: 'g', isOpen: true }
    expect(await changeSite(store, 0, site)).toBe(true)
    expect(await changeSite(store, 0, site)).toBe(false)
    expect(await readSite(store)).toEqual({ ...site, number: 1 })
  })

  it('is closed whatever else happens, and everybody is logged out', async () => {
    await changeSite(store, 0, { gate: 'g', isOpen: false })
    await store.set('sessions/1', encode(1), null)
    let isFaster = true
    store.beforeWrite = async (key) => {
      if (key !== 'site' || !isFaster) return
      isFaster = false
      await changeSite(store, 1, { gate: 'g', isOpen: true })
    }
    await closeSite(store)
    expect(await readSite(store)).toEqual({
      ...{ gate: 'g', number: 3 },
      isOpen: false,
    })
    expect(await store.list('sessions/')).toEqual([])
  })

  it('knows its videos, and which of them are shown', async () => {
    const show = async (
      name: string,
      title: string,
      edition: string | null
    ) => {
      const section = sectionOf(store, name)
      await belongTo(section, title)
      await addName(store, name)
      await change(section, 0, {
        ...{ edition, before: null, takesComments: false },
      })
    }
    await show('b', 'Waves', 'e1')
    await show('a', 'Wind', 'e2')
    await show('c', 'Calm', null)
    await addName(store, 'd')
    expect(await namesIn(store)).toEqual(['b', 'a', 'c', 'd'])
    expect(await videosIn(store)).toEqual([
      { name: 'b', title: 'Waves', edition: 'e1' },
      { name: 'a', title: 'Wind', edition: 'e2' },
    ])
    expect(await readNow(sectionOf(store, 'a'))).not.toHaveProperty('gate')
  })
})
