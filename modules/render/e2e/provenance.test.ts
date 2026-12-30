import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fingerprintOf } from '@videocontrol/command'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { provenanceOf, warningFor } from '@/provenance'

let folder: string
const at = (name: string) => join(folder, name)
const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args],
    { cwd: folder, encoding: 'utf8' }
  ).trim()

beforeEach(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), 'provenance-')))
  mkdirSync(at('video'))
  writeFileSync(at('video/animation.ts'), 'animation')
  writeFileSync(at('video/boat.ts'), 'boat')
  writeFileSync(at('song.wav'), 'song')
  writeFileSync(at('pnpm-lock.yaml'), 'lock')
  writeFileSync(at('.gitignore'), '*.wav\n')
})
afterEach(() => rmSync(folder, { recursive: true }))

function commitAll(): void {
  git('init', '-q')
  git('add', '-A')
  git('commit', '-qm', 'A boat')
}
const look = () =>
  provenanceOf(
    at('video/animation.ts'),
    { sound: '../song.wav', fonts: {}, images: {} },
    [at('video/animation.ts'), at('video/boat.ts'), at('song.wav')]
  )

it('names the commit, and does not mind a song that Git ignores', async () => {
  commitAll()
  const { sources, files } = await look()
  expect(sources).toEqual({ commit: git('rev-parse', 'HEAD'), changed: false })
  expect(warningFor(sources)).toBeUndefined()
  expect(files).toEqual({
    '../song.wav': await fingerprintOf(at('song.wav')),
    '../pnpm-lock.yaml': await fingerprintOf(at('pnpm-lock.yaml')),
  })
})

it('does not mind other files that are not committed', async () => {
  commitAll()
  writeFileSync(at('notes.txt'), 'notes')
  expect((await look()).sources?.changed).toBe(false)
})

it.each([
  ['a module', () => writeFileSync(at('video/boat.ts'), 'sail')],
  ['the lockfile', () => writeFileSync(at('pnpm-lock.yaml'), 'other')],
  [
    'a module that Git ignores',
    () => git('rm', '-q', '--cached', at('video/boat.ts')),
  ],
])('warns when %s is not committed', async (name, change) => {
  commitAll()
  change()
  if (name.includes('ignores')) {
    writeFileSync(at('.gitignore'), '*.wav\nboat.ts\n')
    git('add', '.gitignore')
    git('commit', '-qm', 'Without the boat')
  }
  const { sources } = await look()
  expect(sources?.changed).toBe(true)
  expect(warningFor(sources)).toContain('committed')
})

it('works outside of Git, and says so', async () => {
  const { sources } = await look()
  expect(sources).toBeNull()
  expect(warningFor(sources)).toContain('not in a commit')
})
