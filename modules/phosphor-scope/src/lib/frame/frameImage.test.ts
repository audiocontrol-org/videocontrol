import { afterEach, beforeEach, expect, it, vi } from 'vitest'

function stubImage(decode: () => Promise<void>): void {
  vi.stubGlobal(
    'Image',
    vi.fn(() => ({ src: '', decode }))
  )
}

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it('has the image only once it is loaded', async () => {
  let finish = () => {}
  stubImage(() => new Promise((resolve) => (finish = resolve)))
  const { getFrameImage, loadFrameImage } = await import('./frameImage')

  const loading = loadFrameImage()
  expect(getFrameImage).toThrow('has not been loaded')
  finish()
  await loading

  expect(getFrameImage().src).toContain('frame.webp')
})

it('says what is missing if the image cannot be loaded', async () => {
  stubImage(() => Promise.reject(new Error('no such file')))
  const { getFrameImage, loadFrameImage } = await import('./frameImage')

  await expect(loadFrameImage()).rejects.toThrow(
    'Could not load the picture of the oscilloscope. Reload the page to try again. (no such file)'
  )
  expect(getFrameImage).toThrow('has not been loaded')
})
