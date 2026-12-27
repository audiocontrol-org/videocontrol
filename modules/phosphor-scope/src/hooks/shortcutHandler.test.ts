import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createShortcutHandler } from './shortcutHandler'

class FakeInput extends EventTarget {}

describe('keyboard shortcuts', () => {
  const actions = {
    isLoaded: true,
    togglePlayback: vi.fn(),
    toggleRecording: vi.fn(),
    setMode: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('HTMLInputElement', FakeInput)
    vi.stubGlobal('HTMLTextAreaElement', FakeInput)
  })

  function press(key: string, options: Partial<KeyboardEvent> = {}) {
    const event = {
      key,
      code: key === ' ' ? 'Space' : `Key${key.toUpperCase()}`,
      target: null,
      repeat: false,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      preventDefault: vi.fn(),
      ...options,
    }
    createShortcutHandler(actions)(event)
    return event
  }

  it('handles R, Space and the mode keys', () => {
    expect(press('r').preventDefault).toHaveBeenCalled()
    press(' ')
    press('3')

    expect(actions.toggleRecording).toHaveBeenCalledTimes(1)
    expect(actions.togglePlayback).toHaveBeenCalledTimes(1)
    expect(actions.setMode).toHaveBeenCalledWith('spectrum')
  })

  it('ignores R while it is held down', () => {
    const event = press('r', { repeat: true })

    expect(actions.toggleRecording).not.toHaveBeenCalled()
    expect(event.preventDefault).not.toHaveBeenCalled()
  })

  it('toggles playback once while Space is held down', () => {
    press(' ')
    const event = press(' ', { repeat: true })

    expect(actions.togglePlayback).toHaveBeenCalledTimes(1)
    // Otherwise the page would scroll, or a focused button would be pressed
    expect(event.preventDefault).toHaveBeenCalled()
  })

  it.each(['metaKey', 'ctrlKey', 'altKey'] as const)(
    'leaves combinations with %s to the browser',
    (modifier) => {
      for (const key of ['r', ' ', '1']) {
        const event = press(key, { [modifier]: true })
        expect(event.preventDefault).not.toHaveBeenCalled()
      }

      expect(actions.toggleRecording).not.toHaveBeenCalled()
      expect(actions.togglePlayback).not.toHaveBeenCalled()
      expect(actions.setMode).not.toHaveBeenCalled()
    }
  )

  it('ignores keys typed into an input', () => {
    press('r', { target: new FakeInput() })

    expect(actions.toggleRecording).not.toHaveBeenCalled()
  })
})
