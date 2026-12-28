import { execFile, type ExecFileOptions } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** Runs a file of this folder with tsx, in a process of its own. */
export const runAlone = (
  helper: string,
  args: string[],
  options: ExecFileOptions = {}
) =>
  run(process.execPath, ['--import', 'tsx', `e2e/helpers/${helper}`, ...args], {
    ...options,
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
  })
