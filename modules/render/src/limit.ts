/** Limits how long something may take, so that nothing waits forever. */

/** Waits for work, but only so many milliseconds. Tells whether it is done. */
export async function settledWithin(
  work: Promise<unknown>,
  milliseconds: number
): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<false>((done) => {
    timer = setTimeout(() => done(false), milliseconds)
  })
  try {
    return await Promise.race([work.then(() => true), late])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Gives the result of work, or an error that starts with these words, such as
 * "The browser was not started".
 */
export async function within<Result>(
  milliseconds: number,
  failure: string,
  work: Promise<Result>
): Promise<Result> {
  if (await settledWithin(work, milliseconds)) return work
  throw new Error(`${failure} after ${milliseconds / 1000} s`)
}
