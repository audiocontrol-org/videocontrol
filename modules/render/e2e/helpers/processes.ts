import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

interface Child {
  pid: number
  command: string
}

/** The processes that this one has started and whose command fits. */
export async function childrenLike(pattern: RegExp): Promise<Child[]> {
  const { stdout } = await run('ps', ['-axo', 'pid=,ppid=,command='])
  return stdout
    .split('\n')
    .map((line) => /^\s*(\d+)\s+(\d+) (.*)$/.exec(line))
    .flatMap((parts) =>
      parts && Number(parts[2]) === process.pid && pattern.test(parts[3])
        ? [{ pid: Number(parts[1]), command: parts[3] }]
        : []
    )
}

const browsers = () => childrenLike(/chrom/i)

/** How many browsers this process has started that still run. */
export async function browsersRunning(): Promise<number> {
  return (await browsers()).length
}

/** Ends the browsers that this process has started, as a crash would. */
export async function killBrowsers(): Promise<void> {
  const found = await browsers()
  if (found.length === 0) throw new Error('No browser is running')
  for (const { pid } of found) process.kill(pid, 'SIGKILL')
}

/** How many servers listen in this process. */
export const serversRunning = (): number =>
  process.getActiveResourcesInfo().filter((name) => name === 'TCPServerWrap')
    .length
