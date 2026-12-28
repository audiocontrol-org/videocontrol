import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { errorMessage } from '@videocontrol/video-core'

const run = promisify(execFile)

export interface Running {
  pid: number
  parent: number
  group: number
  command: string
}

/** All processes of this computer, but not those that have only to be read. */
export async function allProcesses(): Promise<Running[]> {
  const { stdout } = await run('ps', [
    '-axo',
    'pid=,ppid=,pgid=,stat=,command=',
  ])
  return stdout.split('\n').flatMap((line) => {
    const parts = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line)
    if (!parts || parts[4].startsWith('Z')) return []
    const [pid, parent, group] = parts.slice(1, 4).map(Number)
    return [{ pid, parent, group, command: parts[5] }]
  })
}

/** Some may have ended by themselves by now. */
export function signalAll(
  processes: readonly Running[],
  signal: NodeJS.Signals
): void {
  for (const { pid } of processes) {
    try {
      process.kill(pid, signal)
    } catch (error) {
      if (!errorMessage(error).includes('ESRCH')) throw error
    }
  }
}

/** The processes that this one has started and whose command fits. */
export async function childrenLike(pattern: RegExp): Promise<Running[]> {
  return (await allProcesses()).filter(
    ({ parent, command }) => parent === process.pid && pattern.test(command)
  )
}

const browsers = () => childrenLike(/chrom/i)

async function signalBrowsers(signal: NodeJS.Signals): Promise<void> {
  const found = await browsers()
  if (found.length === 0) throw new Error('No browser is running')
  signalAll(found, signal)
}

/** How many browsers this process has started that still run. */
export async function browsersRunning(): Promise<number> {
  return (await browsers()).length
}

/** Ends the browsers that this process has started, as a crash would. */
export const killBrowsers = () => signalBrowsers('SIGKILL')

/** Makes them stand still, so that they answer nothing and do not end. */
export const freezeBrowsers = () => signalBrowsers('SIGSTOP')

/** How many servers listen in this process. */
export const serversRunning = (): number =>
  process.getActiveResourcesInfo().filter((name) => name === 'TCPServerWrap')
    .length
