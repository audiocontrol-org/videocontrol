import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Asserts that the current checkout keeps the Remotion-based text-overlay
 * module separate from the default workspace.
 *
 * Usage: tsx scripts/assert-isolation.ts <root|overlay>
 */

const OVERLAY_DIR = 'modules/text-overlay'
const ROOT_LOCKFILE = 'pnpm-lock.yaml'

const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  encoding: 'utf8',
}).trim()

function fromRoot(path: string): string {
  return join(repoRoot, path)
}

function findNodeModules(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.name === 'node_modules' || entry.isDirectory())
    .flatMap((entry) => {
      const path = join(directory, entry.name)
      return entry.name === 'node_modules' ? [path] : findNodeModules(path)
    })
}

function checkRoot(): string[] {
  const store = fromRoot('node_modules/.pnpm')
  if (!existsSync(store)) {
    throw new Error(
      `Cannot check root isolation: ${store} is missing. Run "pnpm install" at the repository root first.`
    )
  }

  const nested = findNodeModules(fromRoot(OVERLAY_DIR)).map((path) => {
    const nodeModules = relative(repoRoot, path)
    return `${nodeModules} exists; root mode needs a checkout with no install under ${OVERLAY_DIR}. Remove ${nodeModules} or use a fresh clone`
  })

  const installed = readdirSync(store)
    .filter((name) => name.includes('remotion'))
    .map(
      (name) => `node_modules/.pnpm/${name} is installed by the root install`
    )

  const mentions = readFileSync(fromRoot(ROOT_LOCKFILE), 'utf8')
    .split('\n')
    .flatMap((line, index) =>
      line.includes('remotion')
        ? [`${ROOT_LOCKFILE}:${index + 1} mentions remotion: ${line.trim()}`]
        : []
    )

  return [...nested, ...installed, ...mentions]
}

function isRootLockfileModified(): boolean {
  const result = spawnSync(
    'git',
    ['diff', '--exit-code', 'HEAD', '--', `:(top)${ROOT_LOCKFILE}`],
    { cwd: repoRoot, encoding: 'utf8' }
  )
  if (result.status === 0) return false
  if (result.status === 1) return true
  throw new Error(
    `Cannot check the root ${ROOT_LOCKFILE}: git diff failed with status ${result.status}: ${result.error?.message ?? result.stderr}`
  )
}

function checkOverlay(): string[] {
  const violations: string[] = []
  const remotion = `${OVERLAY_DIR}/node_modules/remotion`

  if (!existsSync(fromRoot(remotion))) {
    violations.push(
      `${remotion} is missing; run "pnpm install" inside ${OVERLAY_DIR}`
    )
  }
  if (existsSync(fromRoot('node_modules'))) {
    violations.push(
      `${fromRoot('node_modules')} exists; the overlay install must not create a root install`
    )
  }
  if (isRootLockfileModified()) {
    violations.push(
      `root ${ROOT_LOCKFILE} (${fromRoot(ROOT_LOCKFILE)}) differs from HEAD`
    )
  }

  return violations
}

function selectCheck(mode: string | undefined): () => string[] {
  if (mode === 'root') return checkRoot
  if (mode === 'overlay') return checkOverlay
  throw new Error(
    `Unknown isolation mode "${mode ?? ''}". Usage: assert-isolation.ts <root|overlay>`
  )
}

const mode = process.argv[2]
const violations = selectCheck(mode)()

if (violations.length > 0) {
  throw new Error(
    `${violations.length} isolation violation(s):\n${violations.map((v) => `  - ${v}`).join('\n')}`
  )
}

console.log(`Isolation check passed (${mode}).`)
