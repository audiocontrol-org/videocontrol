import { expect, it } from 'vitest'
import { checkStore } from '@/drivers/checkStore'
import type { ReviewStore } from '@/store'
import { fakeStore } from '@/store.fakes'

const problems = (change: (store: ReviewStore) => Partial<ReviewStore>) => {
  const store = fakeStore()
  return checkStore({ ...store, ...change(store) })
}

it('finds nothing wrong with a sound store, and leaves nothing in it', async () => {
  const store = fakeStore()
  expect(await checkStore(store)).toEqual([])
  expect(await store.list('')).toEqual([])
})

it('finds a store that replaces what somebody else wrote', async () => {
  const found = await problems((store) => ({
    set: async (key, value) => {
      const mark = (await store.get(key))?.mark ?? null
      return store.set(key, value, mark)
    },
  }))
  expect(found.length).toBeGreaterThan(0)
})

it('finds a store that lets several be the first', async () => {
  const found = await problems((store) => ({
    set: async (key, value, mark) =>
      (await store.set(key, value, mark)) || mark === null,
  }))
  expect(found.length).toBeGreaterThan(0)
})

it('finds a store that looks and writes in two steps', async () => {
  const found = await problems((store) => ({
    set: async (key, value, mark) => {
      const { mark: now = null } = (await store.get(key)) ?? {}
      if (now !== mark) return false
      // Somebody else can write here
      await new Promise((resolve) => setTimeout(resolve, 1))
      if (mark === null) return store.set(key, value, null)
      const newest = await store.get(key)
      return store.set(key, value, newest?.mark ?? null)
    },
  }))
  expect(found.map(({ check }) => check)).toEqual([
    'Only one of ten changes counts',
  ])
})

it('finds a store that shows old entries', async () => {
  const seen = new Map<string, Awaited<ReturnType<ReviewStore['get']>>>()
  const found = await problems((store) => ({
    get: async (key) => {
      if (!seen.has(key)) seen.set(key, await store.get(key))
      return seen.get(key)
    },
  }))
  expect(found.length).toBeGreaterThan(0)
})

it('finds a store that does not delete, or lists too much', async () => {
  expect(
    (await problems(() => ({ delete: async () => undefined }))).length
  ).toBeGreaterThan(0)
  expect(
    (await problems((store) => ({ list: () => store.list('') }))).length
  ).toBe(0)
  const store = fakeStore()
  await store.set('other', new Uint8Array(1), null)
  expect(
    (await checkStore({ ...store, list: () => store.list('') })).length
  ).toBeGreaterThan(0)
})
