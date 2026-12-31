import { expect, it } from 'vitest'
import { patiently } from '@/patiently'

const failing = (times: number) => {
  const state = { asked: 0 }
  const ask = async () => {
    state.asked += 1
    if (state.asked <= times) throw new TypeError('fetch failed')
    return new Response('here')
  }
  return { state, ask: patiently(ask) }
}
const request = (method: string) =>
  new Request('https://review.test/', { method })

it('asks again when the line breaks', async () => {
  const { ask } = failing(2)
  expect(await (await ask(request('GET'))).text()).toBe('here')
})

it('gives up after three times, and says where nobody answers', async () => {
  const { ask, state } = failing(3)
  await expect(ask(request('HEAD'))).rejects.toThrow('review.test')
  expect(state.asked).toBe(3)
})

it('does nothing twice that could count twice', async () => {
  for (const method of ['POST', 'PUT']) {
    const { ask, state } = failing(1)
    await expect(ask(request(method))).rejects.toThrow()
    expect(state.asked).toBe(1)
  }
})
