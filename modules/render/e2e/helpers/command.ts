/** Runs the built command as a process of its own, as a user does. */
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { allProcesses, type Running } from '@/e2e/helpers/processes'

const CLI = fileURLToPath(new URL('../../dist/cli.js', import.meta.url))

export interface Result {
  status: number | null
  out: string
  err: string
  /** The processes and temporary files that it has left behind. */
  left: string[]
}

export interface Started {
  /** What it has started, and itself. */
  running(): Promise<Running[]>
  /** Resolves with the first line that it writes for its results. */
  firstLine: Promise<string>
  /** Sends a signal to its whole group, as Ctrl+C in a terminal does. */
  interrupt(signal: NodeJS.Signals): void
  ended: Promise<Result>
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
  const ended = new Promise<Result>((done, fail) => {
    child.on('close', (status) => {
      running()
        .then((processes) => {
          const left = [
            ...processes.map(({ command }) => command),
            ...readdirSync(temporary),
          ]
          for (const { pid } of processes) process.kill(pid, 'SIGKILL')
          rmSync(temporary, { recursive: true, force: true })
          done({ status, out, err, left })
        })
        .catch(fail)
    })
  })

  return {
    running,
    firstLine,
    interrupt: (signal) => void process.kill(-pid, signal),
    ended,
  }
}
