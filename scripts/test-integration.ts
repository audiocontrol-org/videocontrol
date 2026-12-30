import { spawnSync } from 'node:child_process'

/**
 * Runs all integration suites one after another, also after one has failed, and
 * says at the end which ones did.
 */

const PARTS: Record<string, string[]> = {
  'the packed packages (check:consumer)': ['check:consumer'],
  'agreements and versions (project)': [
    '--filter',
    '@videocontrol/project',
    'test:integration',
  ],
  'the review of a video (review)': [
    '--filter',
    '@videocontrol/review',
    'test:integration',
  ],
  'the scope app (phosphor-scope)': [
    '--filter',
    '@videocontrol/phosphor-scope',
    'test:e2e',
  ],
  'animations and videos (render)': [
    '--filter',
    '@videocontrol/render',
    'test:integration',
  ],
}

const failed = Object.entries(PARTS).flatMap(([name, args]) => {
  console.log(`\nIntegration: ${name}`)
  const { status, signal, error } = spawnSync('pnpm', args, {
    stdio: 'inherit',
  })
  if (error) throw error
  // Ctrl+C ends all of it, not just one part
  if (signal) process.exit(1)
  return status === 0 ? [] : [name]
})

if (failed.length > 0) {
  console.error(`\nIntegration failed: ${failed.join(', ')}`)
  process.exitCode = 1
} else {
  console.log('\nAll integration suites passed.')
}
