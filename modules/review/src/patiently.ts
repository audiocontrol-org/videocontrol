type Ask = (request: Request) => Promise<Response>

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
        throw new Error(`${host} cannot be reached`, { cause: error })
      }
    }
  }
