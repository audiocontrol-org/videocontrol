/** Runs commands for tests, as from a folder. */
import { run } from '@/commands'

export interface Outcome {
  status: number
  out: string
  /** Everything that it wrote, also about errors. */
  all: string
}

export async function runIn(
  folder: string,
  args: string[],
  tracked: string[] = []
): Promise<Outcome> {
  const texts = { out: '', err: '' }
  const status = await run(args, {
    here: folder,
    out: { write: (text: string) => (texts.out += text) },
    err: { write: (text: string) => (texts.err += text) },
    now: () => new Date('2027-01-02T10:00:00Z'),
    trackedIn: async () => tracked,
  })
  return { status, out: texts.out, all: texts.out + texts.err }
}
