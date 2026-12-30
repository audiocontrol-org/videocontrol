/** The commands of "videocontrol-review". */
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import {
  attempt,
  leaveOut,
  readIfThere,
  showPage,
  writeJson,
  type Showing,
} from '@videocontrol/command'
import { openProject } from '@videocontrol/project'
import { HELP, readCommand, type Command } from '@/args'
import { openLocally } from '@/drivers/local'
import { reviewIn } from '@/files'
import { STILLS } from '@/stills'

/** What a command needs from the process that runs it. */
export interface Surroundings extends Showing {
  /** The folder that paths start from. */
  here: string
}

type Options<Name> = Omit<Extract<Command, { name: Name }>, 'name'>

async function init(
  { folder: named, title }: Options<'init'>,
  { here, out }: Surroundings
): Promise<void> {
  const folder = resolve(here, named)
  // Throws if no video was started there
  await openProject(folder)
  const file = join(reviewIn(folder), 'review.json')
  if ((await readIfThere(file)) !== undefined) {
    throw new Error(`${folder} has a review already`)
  }
  await mkdir(reviewIn(folder), { recursive: true })
  await leaveOut(folder, [`/${STILLS}/`])
  await writeJson(file, { title })
  out.write(`Started the review of "${title}" in ${reviewIn(folder)}\n`)
}

async function open(
  { folder, tailnet, inBrowser }: Options<'open'>,
  surroundings: Surroundings
): Promise<void> {
  surroundings.err.write('Reading the video and its stills.\n')
  const page = await openLocally(resolve(surroundings.here, folder), {
    tailnet,
  })
  await showPage(page, 'review', inBrowser, surroundings)
}

async function runCommand(
  command: Command,
  surroundings: Surroundings
): Promise<void> {
  switch (command.name) {
    case 'help':
      surroundings.out.write(HELP)
      return
    case 'init':
      return init(command, surroundings)
    case 'open':
      return open(command, surroundings)
  }
}

/** Runs what comes after "videocontrol-review". Returns the status to end with. */
export const run = (
  args: string[],
  surroundings: Surroundings
): Promise<number> =>
  attempt(
    () => runCommand(readCommand(args), surroundings),
    surroundings.err,
    surroundings.stop
  )
