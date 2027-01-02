/** Sends something that can be sent again, because lines break. */
export async function threeTimes(run: () => Promise<unknown>): Promise<void> {
  for (let tries = 1; ; tries += 1) {
    try {
      await run()
      return
    } catch (error) {
      if (tries === 3) throw error
    }
  }
}
