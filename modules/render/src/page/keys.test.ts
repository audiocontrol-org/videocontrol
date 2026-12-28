import { describe, expect, it } from 'vitest'
import { commandFor, type Key } from '@/page/keys'

const press = (key: string, changes: Partial<Key> = {}) =>
  commandFor({
    key,
    repeat: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...changes,
  })

describe('commandFor', () => {
  it('knows the space bar and the arrow keys', () => {
    expect(press(' ')).toBe('toggle')
    expect(press('ArrowLeft')).toBe('back')
    expect(press('ArrowRight')).toBe('forward')
  })

  it('leaves all other keys to the browser', () => {
    for (const key of ['Enter', 'Tab', 'ArrowUp', 'ArrowDown', 'a', 'Escape']) {
      expect(press(key), key).toBeUndefined()
    }
  })

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)(
    'leaves shortcuts with %s to the browser',
    (modifier) => {
      for (const key of [' ', 'ArrowLeft', 'ArrowRight']) {
        expect(press(key, { [modifier]: true })).toBeUndefined()
      }
    }
  )

  it('steps on while an arrow key is held, but plays only once', () => {
    expect(press('ArrowRight', { repeat: true })).toBe('forward')
    expect(press(' ', { repeat: true })).toBe('nothing')
  })
})
