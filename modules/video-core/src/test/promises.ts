/** A promise to settle by hand. */
export function deferred<T = void>() {
  let resolve: (value: T) => void = () => {}
  let reject: (error: Error) => void = () => {}
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

/** Lets every pending promise callback run. */
export const settle = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0))
