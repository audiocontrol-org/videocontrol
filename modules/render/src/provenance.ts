/** What a video is made from, as it is when rendering begins. */
import { execFile } from 'node:child_process'
import { access } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { promisify } from 'node:util'
import { fingerprintOf, ifThere, type Rendered } from '@videocontrol/command'
import type { SceneFiles } from '@videocontrol/scene'
import { listedPaths, sceneFilePath } from '@/files'

const exec = promisify(execFile)

const LOCKFILES = [
  'pnpm-lock.yaml',
  'package-lock.json',
  'yarn.lock',
  'bun.lock',
]

/** The lockfile that is nearest above a folder. */
async function findLockfile(folder: string): Promise<string | undefined> {
  for (const name of LOCKFILES) {
    const file = join(folder, name)
    const there = await ifThere(access(file).then(() => true))
    if (there) return file
  }
  const parent = dirname(folder)
  return parent === folder ? undefined : findLockfile(parent)
}

async function git(folder: string, args: string[]): Promise<string> {
  const { stdout } = await exec('git', args, {
    cwd: folder,
    // Else a name such as "[a].png" would stand for others
    env: { ...process.env, GIT_LITERAL_PATHSPECS: '1' },
    maxBuffer: 16 * 1024 * 1024,
  })
  return stdout.trim()
}

/** The commit that is checked out, or null if there is none or no Git. */
const commitIn = (folder: string): Promise<string | null> =>
  git(folder, ['rev-parse', '--verify', 'HEAD']).catch(() => null)

/** Whether something is not committed. Files elsewhere are never committed. */
async function isChanged(
  folder: string,
  files: readonly string[],
  options: string[] = []
): Promise<boolean> {
  if (files.length === 0) return false
  const status = ['status', '--porcelain', ...options, '--', ...files]
  return git(folder, status).then(
    (lines) => lines !== '',
    () => true
  )
}

async function sourcesOf(
  folder: string,
  modules: readonly string[],
  others: readonly string[]
): Promise<Rendered['sources']> {
  const commit = await commitIn(folder)
  if (commit === null) return null
  const changed = await Promise.all([
    isChanged(folder, modules, ['--ignored']),
    // A song that Git ignores on purpose is known by its fingerprint
    isChanged(folder, others),
  ])
  return { commit, changed: changed.includes(true) }
}

/** Looks up the commit, and the fingerprints of what Git may not have. */
export async function provenanceOf(
  sceneFile: string,
  files: SceneFiles,
  ownFiles: readonly string[]
): Promise<Pick<Rendered, 'sources' | 'files'>> {
  const folder = dirname(sceneFile)
  const lockfile = await findLockfile(folder)
  const listed = new Set(
    listedPaths(files).map((path) => sceneFilePath(sceneFile, path))
  )
  const others = [...listed, ...(lockfile === undefined ? [] : [lockfile])]
  const [sources, ...prints] = await Promise.all([
    sourcesOf(
      folder,
      ownFiles.filter((file) => !listed.has(file)),
      others
    ),
    ...others.map(fingerprintOf),
  ])
  return {
    sources,
    files: Object.fromEntries(
      others.map((file, index) => [relative(folder, file), prints[index]])
    ),
  }
}

/** What to tell the person before the work begins, if anything. */
export function warningFor(sources: Rendered['sources']): string | undefined {
  if (sources?.changed === false) return undefined
  const why = sources
    ? 'Not all that this scene is made of is committed'
    : 'This scene is not in a commit of Git'
  return `${why}, so nobody could make exactly this video again from its sources.\n`
}
