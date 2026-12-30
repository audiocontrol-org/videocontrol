import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('can be read where there is no store, as Netlify does first', async () => {
  vi.stubGlobal('videocontrolReview', {
    ...{ gate: 'g', keyHash: 'h', ways: ['google'], door: {} },
  })
  const { config } = await import('@/drivers/netlify/edge')
  expect(config).toEqual({ path: '/*' })
})
