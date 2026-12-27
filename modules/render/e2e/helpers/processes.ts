import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** The commands of the processes that this one has started. */
export async function childCommands(): Promise<string[]> {
  const { stdout } = await run('ps', ['-axo', 'ppid=,command='])
  return stdout
    .split('\n')
    .map((line) => /^\s*(\d+) (.*)$/.exec(line))
    .flatMap((parts) =>
      parts && Number(parts[1]) === process.pid ? [parts[2]] : []
    )
}

/** How many browsers this process has started that still run. */
export async function browsersRunning(): Promise<number> {
  const commands = await childCommands()
  return commands.filter((command) => /chrom/i.test(command)).length
}
