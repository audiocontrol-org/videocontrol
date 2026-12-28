/** Runs the built command as a process of its own, as a user does. */
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { allProcesses, signalAll, type Running } from '@/e2e/helpers/processes'

/** How long a process that was ended may take to be gone, in milliseconds. */
const GRACE = 3000
/** After this, it is printed, so that a person can see that it was slow. */
const SOON = 500

const CLI = fileURLToPath(new URL('../../dist/cli.js', import.meta.url))

export interface Result {
  status: number | null
  out: string
  err: string
  /** The processes and temporary files that it has left behind. */
  left: string[]
}

export interface Started {
  /** Itself and what it has started. Not to be asked after its end. */
  running(): Promise<Running[]>
  /** Resolves with the first line that it writes for its results. */
  firstLine: Promise<string>
  /** Sends a signal to its whole group, as Ctrl+C in a terminal does. */
  interrupt(signal: NodeJS.Signals): void
  ended: Promise<Result>
  /** Resolves with the status, before anything is checked. */
  closed: Promise<number | null>
  /** Ends it at once, if it still runs. */
  end(): Promise<void>
}

/** Starts "videocontrol" in a folder. It has a group and a TMPDIR of its own. */
export function start(
  folder: string,
  args: string[],
  env: Record<string, string> = {}
): Started {
  const temporary = mkdtempSync(join(tmpdir(), 'command-'))
  const child = spawn(process.execPath, [CLI, ...args], {
    cwd: folder,
    env: { ...process.env, TMPDIR: temporary, ...env },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const { pid } = child
  if (pid === undefined) throw new Error('The command did not start')

  // A browser has a group of its own, but its profile is in the TMPDIR
  const running = async () =>
    (await allProcesses()).filter(
      ({ group, command }) => group === pid || command.includes(temporary)
    )

  let out = ''
  let err = ''
  child.stderr.on('data', (data) => (err += String(data)))
  const firstLine = new Promise<string>((found) =>
    child.stdout.on('data', (data) => {
      out += String(data)
      if (out.includes('\n')) found(out.slice(0, out.indexOf('\n')))
    })
  )
  async function clear(): Promise<string[]> {
    const start = performance.now()
    const passed = () => Math.round(performance.now() - start)
    let slow: Running[] = []
    let processes = await running()
    while (processes.length > 0 && passed() < GRACE) {
      const now = await running()
      // Only those from before: a new process of others may get the same number
      processes = processes.filter((old) =>
        now.some(({ pid }) => pid === old.pid)
      )
      if (slow.length === 0 && passed() > SOON) slow = processes
    }
    if (slow.length > 0) {
      const names = slow.map(({ command }) => command.slice(0, 150)).join('\n')
      console.warn(`Gone only after ${passed()} ms:\n${names}`)
    }
    const left = processes.map(({ command }) => command)
    left.push(...readdirSync(temporary))
    signalAll(processes, 'SIGKILL')
    rmSync(temporary, { recursive: true, force: true })
    return left
  }

  const closed = new Promise<number | null>((done) =>
    child.on('close', (status) => done(status))
  )
  const ended = closed.then(async (status) => ({
    status,
    left: await clear(),
    out,
    err,
  }))

  return {
    running,
    firstLine,
    interrupt: (signal) => void process.kill(-pid, signal),
    ended,
    closed,
    async end() {
      const { exitCode, signalCode } = child
      if (exitCode === null && signalCode === null)
        signalAll(await running(), 'SIGKILL')
      await ended
    },
  }
}
