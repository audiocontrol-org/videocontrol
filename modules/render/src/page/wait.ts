/** Waiting in the page. */

export const wait = (milliseconds: number) =>
  new Promise<void>((done) => setTimeout(done, milliseconds))

/** In a tab in the background, this waits until the tab is seen again. */
export const nextPaint = () =>
  new Promise<void>((done) => requestAnimationFrame(() => done()))
