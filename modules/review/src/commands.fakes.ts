/** Runs a command as a person would, for tests. */
import { run } from '@/commands'
import type { Online } from '@/onlineCommands'

const NOTHING: Online = {
  ...{ drivers: [], filesDrivers: [], keys: '/nowhere', pages: new Map() },
  screener: { screen: () => Promise.reject(new Error('It must not screen')) },
}

export async function runIn(
  here: string,
  args: string[],
  online: Online = NOTHING
): Promise<{ status: number; out: string; err: string }> {
  let [out, err] = ['', '']
  const status = await run(args, {
    ...{ here, ...online },
    out: { write: (text: string) => (out += text) },
    err: { write: (text: string) => (err += text) },
    stop: new AbortController().signal,
    openInBrowser: () => Promise.reject(new Error('It must not open')),
  })
  return { status, out, err }
}
