import { expect, it } from 'vitest'
import { urlIn } from '@/address'

it('leads to the gate, which has the files', () => {
  expect(urlIn({ edition: 'e', addresses: undefined }, 'a b.jpg')).toBe(
    './file/e/a%20b.jpg'
  )
  expect(urlIn({ edition: null }, 'a.jpg')).toBe('./file/a.jpg')
})

it('leads to where the files are, if that is elsewhere', () => {
  const review = { edition: 'e', addresses: { 'a.jpg': 'https://x.test/1' } }
  expect(urlIn(review, 'a.jpg')).toBe('https://x.test/1')
  expect(() => urlIn(review, 'b.jpg')).toThrow('No address for b.jpg')
})
