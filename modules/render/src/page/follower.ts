/** Draws the pictures that are due, one at a time. */

export interface FollowerParts {
  /** The picture that is due after so many seconds. */
  due(later: number): number
  draw(frame: number): void
  /** Resolves when the picture is really finished and can be seen. */
  finished(): Promise<void>
  onShown(frame: number): void
  /** After an error, nothing more is drawn. */
  onError(error: unknown): void
  /** The time in milliseconds. */
  now(): number
}

export interface Follower {
  /** Draws until the picture that is due is shown. Call it at any change. */
  follow(): void
}

/** So many of the last pictures say how long the next one takes. */
const REMEMBERED = 3

/**
 * A picture is started only when the one before is finished, so that slow
 * pictures are skipped and never queue up behind the sound. It is the one that
 * is due when it will be finished, going by the quickest of the last few.
 */
export function createFollower(parts: FollowerParts): Follower {
  let shown: number | undefined
  let busy = false
  let took: number[] = []

  const next = () =>
    parts.due(took.length < REMEMBERED ? 0 : Math.min(...took) / 1000)

  async function drawUntilDue(): Promise<void> {
    let frame = next()
    while (frame !== shown) {
      const start = parts.now()
      parts.draw(frame)
      await parts.finished()
      took = [...took, parts.now() - start].slice(-REMEMBERED)
      shown = frame
      parts.onShown(frame)
      frame = next()
    }
  }

  return {
    follow() {
      if (busy) return
      busy = true
      drawUntilDue().then(
        () => (busy = false),
        // It stays busy: an animation that has failed may draw anything
        (error: unknown) => parts.onError(error)
      )
    },
  }
}
