import { execFile } from 'node:child_process'
import { cp, mkdtemp, readdir, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

/**
 * Asserts that video-core can be packed, installed outside this repository and
 * used there. An integration test: run it locally with `pnpm check:consumer`.
 */

const PACKAGE = '@videocontrol/video-core'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const exec = promisify(execFile)

async function run(
  cwd: string,
  command: string,
  args: string[]
): Promise<string> {
  try {
    const { stdout } = await exec(command, args, {
      cwd,
      maxBuffer: 16 * 1024 * 1024,
    })
    return stdout
  } catch (error) {
    // The compilers report on stdout, which the error message leaves out
    const output =
      error instanceof Error && 'stdout' in error ? String(error.stdout) : ''
    throw new Error(
      `"${command} ${args.join(' ')}" failed in ${cwd}\n${output}${String(error)}`
    )
  }
}

async function pack(destination: string): Promise<string> {
  await run(join(repoRoot, 'modules/video-core'), 'pnpm', [
    'pack',
    '--pack-destination',
    destination,
  ])
  const [tarball, ...others] = await readdir(destination)
  if (tarball === undefined || others.length > 0) {
    throw new Error(`Expected pnpm pack to leave one tarball in ${destination}`)
  }
  return join(destination, tarball)
}

async function checkTarball(tarball: string): Promise<string[]> {
  const listing = await run(repoRoot, 'tar', ['-tzf', tarball])
  const files = listing.split('\n').filter((line) => line !== '')
  console.log(`Tarball files:\n${files.map((f) => `  ${f}`).join('\n')}`)

  const violations: string[] = []
  if (!files.includes('package/LICENSE')) {
    violations.push('the tarball has no package/LICENSE')
  }
  if (!files.some((file) => file.startsWith('package/dist/'))) {
    violations.push('the tarball has nothing under package/dist/')
  }
  for (const file of files) {
    if (file.startsWith('package/src/') || file.includes('.test.')) {
      violations.push(`the tarball must not contain ${file}`)
    }
  }
  return violations
}

async function checkLocation(project: string): Promise<string[]> {
  const installed = await realpath(join(project, 'node_modules', PACKAGE))
  const fromRepo = relative(await realpath(repoRoot), installed)
  const outside = fromRepo === '..' || fromRepo.startsWith(`..${sep}`)
  return outside
    ? []
    : [`${PACKAGE} is installed inside the repository, at ${installed}`]
}

/** Runs every command in parallel and returns the failures of all of them. */
async function checkUsage(project: string): Promise<string[]> {
  const pnpmExec = ['--ignore-workspace', 'exec']
  const results = await Promise.allSettled([
    run(project, 'pnpm', [...pnpmExec, 'tsc', '-p', 'tsconfig.json']),
    run(project, 'pnpm', [...pnpmExec, 'tsc', '-p', 'tsconfig.nodenext.json']),
    run(project, 'pnpm', [...pnpmExec, 'vite', 'build']),
    run(project, 'node', ['import-all.mjs']),
  ])
  return results.flatMap((result) =>
    result.status === 'rejected' ? [String(result.reason)] : []
  )
}

function assertNone(violations: string[]): void {
  if (violations.length > 0) {
    throw new Error(
      `${violations.length} consumer check failure(s):\n${violations.map((v) => `  - ${v}`).join('\n')}`
    )
  }
}

async function checkConsumer(workspace: string): Promise<void> {
  const packed = join(workspace, 'pack')
  const project = join(workspace, 'project')

  const tarball = await pack(packed)
  await cp(join(repoRoot, 'test/consumer'), project, { recursive: true })
  // Installs the tarball and the project's development dependencies
  await run(project, 'pnpm', ['--ignore-workspace', 'add', tarball])

  assertNone([
    ...(await checkLocation(project)),
    ...(await checkTarball(tarball)),
  ])
  assertNone(await checkUsage(project))
}

const workspace = await mkdtemp(join(tmpdir(), 'video-core-consumer-'))
try {
  await checkConsumer(workspace)
  console.log('Consumer check passed.')
} finally {
  await rm(workspace, { recursive: true, force: true })
}
