import { execFile, execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { readRecord } from '@/entries'

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const RECORD = 'agreements/decisions.json'

let folder: string
const at = (name: string) => join(folder, name)
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'project-cli-'))
})
afterEach(() => rmSync(folder, { recursive: true }))

/** Runs the built command, and gives its status and all that it wrote. */
const run = (...args: string[]) =>
  new Promise<{ status: number; text: string }>((done) => {
    const child = execFile(
      process.execPath,
      [CLI, ...args],
      { cwd: folder },
      (_error, out, err) =>
        done({ status: child.exitCode ?? -1, text: out + err })
    )
  })

it('loses no entry when ten are recorded at once', async () => {
  await run('init', '--open', 'no')
  const writes = Array.from({ length: 10 }, (_, index) => {
    const entry = {
      ...{ type: 'exception', agreement: 'yes-is-said', case: `Case ${index}` },
      ...{ heard: 'chat', words: 'Yes.', why: null },
    }
    writeFileSync(at(`${index}.json`), JSON.stringify(entry))
    return run('record', `${index}.json`)
  })
  const results = await Promise.all(writes)
  const { entries } = readRecord(readFileSync(at(RECORD), 'utf8'), RECORD)
  const cases = entries.map((entry) =>
    entry.type === 'exception' ? entry.case : ''
  )
  const written = results.flatMap(({ status }, index) =>
    status === 0 ? `Case ${index}` : []
  )
  expect(written.length).toBeGreaterThan(0)
  expect([...cases].sort()).toEqual(written)
  for (const { status, text } of results)
    if (status !== 0) expect(text).toMatch(/another session/i)
  expect(readdirSync(at('agreements'))).not.toContain('.writing')
})

it('asks Git which private files it follows', async () => {
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: folder, stdio: 'pipe' })
  git('init', '-q')
  await run('init', '--open', 'yes')
  expect(await run('check')).toEqual({ status: 0, text: 'Nothing is wrong\n' })
  git('add', '--force', RECORD)
  const { status, text } = await run('check')
  expect(status).toBe(1)
  expect(text).toContain(RECORD)
})

it('does not say that all is well when Git cannot answer', async () => {
  execFileSync('git', ['init', '-q'], { cwd: folder })
  await run('init', '--open', 'yes')
  writeFileSync(at('.git/index'), 'broken')
  const { status, text } = await run('check')
  expect(status).toBe(1)
  expect(text).toMatch(/Git cannot say/)
})

it('keeps the map from one command to the next', async () => {
  await run('init', '--open', 'no')
  const entry = {
    ...{ type: 'map', adds: [{ area: 'story', name: 'Intro' }] },
    ...{ heard: 'chat', words: 'It begins at dawn.', why: null },
  }
  writeFileSync(at('entry.json'), JSON.stringify(entry))
  await run('record', 'entry.json')
  writeFileSync(at('intro.mp4'), 'The boat')
  const { status } = await run('work', 'renders/Intro', '--made', 'intro.mp4')
  expect(status).toBe(0)
  await run('work', 'storyboard/Intro')
  const { text } = await run('status')
  expect(text).toContain('- Storyboard: 0 of 1 settled. We are here: Intro')
  expect(text).toContain('- Renders: 0 of 1 settled. Made: Intro')
})
