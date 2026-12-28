/** Runs commands as a person would who has never seen this repository. */
import { execFile } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { delimiter, isAbsolute, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

export const REPOSITORY = realpathSync(
  fileURLToPath(new URL('../..', import.meta.url))
)

const exec = promisify(execFile)

/** Far more than any command needs, in milliseconds. */
const LONGEST = 600_000

export function isInRepository(path: string): boolean {
  const fromHere = relative(REPOSITORY, path)
  return (
    fromHere !== '..' &&
    !fromHere.startsWith(`..${sep}`) &&
    !isAbsolute(fromHere)
  )
}

/** What pnpm and tsx tell the programs that they start here. */
const OURS = /^(npm_|NODE_OPTIONS$|NODE_PATH$|INIT_CWD$|PNPM_(?!HOME$))/i

/** This environment without the ways into the repository, such as to its tsx. */
function outsideEnvironment(): NodeJS.ProcessEnv {
  const { PATH = '', ...others } = process.env
  const kept = Object.entries(others).filter(([name]) => !OURS.test(name))
  const path = PATH.split(delimiter).filter((folder) => !isInRepository(folder))
  return { ...Object.fromEntries(kept), PATH: path.join(delimiter) }
}

/** What a program wrote before it failed, or why it could not be started. */
function outputOf(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  // The compilers report on stdout, which the error message leaves out
  const output = ['stdout', 'stderr']
    .map((stream) => Reflect.get(error, stream))
    .filter((text) => typeof text === 'string')
    .join('')
  return output.trim() === '' ? String(error) : output
}

/** Runs a program and returns what it writes to standard output. */
export async function run(
  cwd: string,
  command: string,
  args: string[],
  env: Record<string, string> = {}
): Promise<string> {
  try {
    const { stdout } = await exec(command, args, {
      cwd,
      env: { ...outsideEnvironment(), ...env },
      maxBuffer: 16 * 1024 * 1024,
      timeout: LONGEST,
    })
    return stdout
  } catch (error) {
    throw new Error(
      `"${command} ${args.join(' ')}" failed in ${cwd}\n${outputOf(error)}`
    )
  }
}

/** Runs lines as they are typed into a terminal, up to the first that fails. */
export async function runLines(
  cwd: string,
  lines: string,
  env: Record<string, string> = {}
): Promise<void> {
  for (const line of lines.trim().split('\n'))
    await run(cwd, 'bash', ['-c', line], env)
}

/** Runs what has to fail, and returns what it says about it. */
export async function runInVain(
  cwd: string,
  command: string,
  args: string[],
  env: Record<string, string>
): Promise<string> {
  const failure = await run(cwd, command, args, env).then(
    () => undefined,
    (error: unknown) => String(error)
  )
  if (failure !== undefined) return failure
  throw new Error(`"${command} ${args.join(' ')}" should have failed in ${cwd}`)
}
