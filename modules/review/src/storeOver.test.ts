import { beforeEach, expect, it } from 'vitest'
import { checkStore } from '@/drivers/checkStore'
import { hashOf, randomKey } from '@/store'
import { fakeStore, type FakeStore } from '@/store.fakes'
import { answerStore, storeAt } from '@/storeOver'

const KEY = randomKey()
const address = 'https://review.test'
let store: FakeStore
let answer: Awaited<ReturnType<typeof answerStore>>
beforeEach(async () => {
  store = fakeStore()
  answer = answerStore({ store, keyHash: await hashOf(KEY), gate: 'gate-1' })
})
const at = (key = KEY) =>
  storeAt({
    ...{ address, key },
    ask: async (request) =>
      (await answer(request)) ?? new Response('Log in first', { status: 401 }),
  })

it('does all that a store must do', async () => {
  expect(await checkStore(at())).toEqual([])
})

it('brings bytes and names back as they were', async () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, index) => index)
  const key = 'editions/1/files/a & b?c=d#e.jpg/0'
  expect(await at().set(key, bytes, null)).toBe(true)
  expect((await at().get(key))?.value).toEqual(bytes)
  expect(await at().list('editions/1/')).toEqual([key])
  expect(await at().get('editions/2')).toBeUndefined()
})

it('does nothing at all without the right key', async () => {
  await store.set('now', new Uint8Array(1), null)
  const other = at(randomKey())
  await expect(other.get('now')).rejects.toThrow('does not know the key')
  await expect(other.list('')).rejects.toThrow('does not know the key')
  await expect(other.set('x', new Uint8Array(1), null)).rejects.toThrow()
  await expect(other.delete('now')).rejects.toThrow()
  expect(await store.list('')).toEqual(['now'])
  for (const authorization of [
    '',
    'Bearer ',
    `Bearer ${await hashOf(KEY)}`,
    KEY,
  ]) {
    const headers = { authorization }
    const request = new Request(`${address}/store?prefix=`, { headers })
    expect(await answer(request)).toBeUndefined()
  }
})

it('says that the store failed, and not how', async () => {
  store.answers = false
  const failed = at().get('now')
  await expect(failed).rejects.toThrow('The store did not answer')
  await expect(failed).rejects.not.toThrow('secret')
})

it('says which gate is there, if it knows the key', async () => {
  expect(await at().gateThere()).toBe('gate-1')
  expect(await at(randomKey()).gateThere()).toBeUndefined()
})
