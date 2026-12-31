type Ask = (request: Request) => Promise<Response>

const NO_ANSWER = 'NoAnswer'

/** Nothing is known then, neither good nor bad. */
export function noAnswer(message: string, cause?: unknown): Error {
  const error = new Error(message, { cause })
  error.name = NO_ANSWER
  return error
}
export const isNoAnswer = (error: unknown): boolean =>
  error instanceof Error && error.name === NO_ANSWER

/** Asks again if the line breaks, where asking twice changes nothing. */
export const patiently =
  (ask: Ask): Ask =>
  async (request) => {
    const most = ['GET', 'HEAD', 'DELETE'].includes(request.method) ? 3 : 1
    for (let tries = 1; ; tries += 1) {
      try {
        return await ask(request)
      } catch (error) {
        if (tries < most) continue
        const { host } = new URL(request.url)
        throw noAnswer(`${host} cannot be reached`, error)
      }
    }
  }
