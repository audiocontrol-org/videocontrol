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

const outputOf = (error: unknown, stream: 'stdout' | 'stderr'): string =>
  error instanceof Error && stream in error
    ? String(Reflect.get(error, stream))
    : ''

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
    })
    return stdout
  } catch (error) {
    // The compilers report on stdout, which the error message leaves out
    throw new Error(
      `"${command} ${args.join(' ')}" failed in ${cwd}\n${outputOf(error, 'stdout')}${String(error)}`
    )
  }
}

/** Runs lines as they are typed into a terminal, up to the first that fails. */
export const runLines = (cwd: string, lines: string): Promise<string> =>
  run(cwd, 'bash', ['-e', '-c', lines])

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
