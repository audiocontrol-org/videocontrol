/** Talks with the server of the preview. */
import { isObject, type SceneFiles } from '@videocontrol/scene'
import { toError } from '@videocontrol/video-core'
import {
  CHANGES_ROUTE,
  ERROR_ROUTE,
  FILES_ROUTE,
  type Change,
} from '@/previewRoutes'

async function post(route: string, body: string): Promise<unknown> {
  const response = await fetch(route, { method: 'POST', body })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

/** Lets the page load these files, and has the server watch them. */
export async function sendFiles(files: SceneFiles): Promise<void> {
  await post(FILES_ROUTE, JSON.stringify(files))
}

/** An error as the page shows it. */
export interface Explained {
  message: string
  place?: string
}

/** Asks the server what it knows about an error, such as its place. */
export async function explain(thrown: unknown): Promise<Explained> {
  const { message, stack } = toError(thrown)
  const info = await post(ERROR_ROUTE, stack ?? '')
  if (!isObject(info) || !Array.isArray(info.problems)) {
    throw new Error('The server of the preview gave no answer about an error')
  }
  // The browser says only that it could not load a module, and Vite says why
  if (info.problems.length > 0) return { message: info.problems.join('\n\n') }
  const { place } = info
  return typeof place === 'string' ? { message, place } : { message }
}

function parseChange(text: string): Change {
  const change: unknown = JSON.parse(text)
  if (isObject(change)) {
    const { name, count, used } = change
    if (
      typeof name === 'string' &&
      typeof count === 'number' &&
      typeof used === 'boolean'
    ) {
      return { name, count, used }
    }
  }
  throw new Error(`The server of the preview sent something else: ${text}`)
}

export interface Listener {
  onChange(change: Change): void
  /** Called with true when the server is gone, and with false when it is back. */
  onLost(lost: boolean): void
}

/**
 * Resolves with the name of the scene when the server is listening, so that no
 * later change is missed.
 */
export function listenForChanges({
  onChange,
  onLost,
}: Listener): Promise<string> {
  const events = new EventSource(CHANGES_ROUTE)
  let count: number | undefined
  let back = false
  return new Promise((connected) => {
    events.onerror = () => onLost(true)
    events.onopen = () => {
      onLost(false)
      back = true
    }
    events.onmessage = ({ data }) => {
      const change = parseChange(String(data))
      if (count === undefined) connected(change.name)
      // After a break, the first message does not say what was missed
      else if (change.count !== count) {
        onChange({ ...change, used: change.used || back })
      }
      count = change.count
      back = false
    }
  })
}
