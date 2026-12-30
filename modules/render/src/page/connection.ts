/** Talks with the server of the preview. */
import { isObject, type AnimationFiles } from '@videocontrol/animation'
import {
  CHANGES_ROUTE,
  ERROR_ROUTE,
  FILES_ROUTE,
  type Change,
} from '@/previewRoutes'
import { thrownParts, type ErrorInfo, type ThrownError } from '@/thrown'

async function post(route: string, body: string): Promise<unknown> {
  const response = await fetch(route, { method: 'POST', body })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

/** Lets the page load these files, and has the server watch them. */
export async function sendFiles(files: AnimationFiles): Promise<void> {
  await post(FILES_ROUTE, JSON.stringify(files))
}

/** Asks the server what it knows about an error, such as its place. */
export async function explain(
  thrown: unknown,
  problemsBefore: number
): Promise<ErrorInfo> {
  const error: ThrownError = { ...thrownParts(thrown), problemsBefore }
  const info = await post(ERROR_ROUTE, JSON.stringify(error))
  if (!isObject(info) || typeof info.message !== 'string') {
    throw new Error('The server of the preview gave no answer about an error')
  }
  const { place } = info
  return {
    message: info.message,
    place: typeof place === 'string' ? place : undefined,
  }
}

function parseChange(text: string): Change {
  const change: unknown = JSON.parse(text)
  if (isObject(change)) {
    const { name, count, problems, used } = change
    if (
      typeof name === 'string' &&
      typeof count === 'number' &&
      typeof problems === 'number' &&
      typeof used === 'boolean'
    ) {
      return { name, count, problems, used }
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
 * Resolves with the server's first message, so that no later change is missed.
 */
export function listenForChanges({
  onChange,
  onLost,
}: Listener): Promise<Change> {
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
      if (count === undefined) connected(change)
      // After a break, the first message does not say what was missed
      else if (change.count !== count) {
        onChange({ ...change, used: change.used || back })
      }
      count = change.count
      back = false
    }
  })
}
