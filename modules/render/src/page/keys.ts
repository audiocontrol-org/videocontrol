/** What the keys of the preview do, wherever the focus is. */

export type Key = Pick<
  KeyboardEvent,
  'key' | 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'
>

export type Command = 'toggle' | 'back' | 'forward' | 'nothing'

/**
 * The command of a key, or undefined for a key that is the browser's. A held
 * space bar is ours but does nothing: it must not press a button either.
 */
export function commandFor(key: Key): Command | undefined {
  if (key.altKey || key.ctrlKey || key.metaKey || key.shiftKey) return undefined
  switch (key.key) {
    case ' ':
      return key.repeat ? 'nothing' : 'toggle'
    case 'ArrowLeft':
      return 'back'
    case 'ArrowRight':
      return 'forward'
    default:
      return undefined
  }
}
