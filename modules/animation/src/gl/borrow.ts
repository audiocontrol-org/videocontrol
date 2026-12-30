/** Targets that are needed only while something is drawn. */
import type { Target, Targets } from './targets'

/**
 * Calls draw, which passes every target that it borrows through borrow(), and
 * releases them all afterwards, also after an error.
 */
export function borrowing<Result>(
  release: Targets['release'],
  draw: (borrow: (target: Target) => Target) => Result
): Result {
  const borrowed: Target[] = []
  try {
    return draw((target) => {
      borrowed.push(target)
      return target
    })
  } finally {
    release(...borrowed)
  }
}
