import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { git } from '@videocontrol/command'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { GUARD, guard } from '@/guard'

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'guard-'))
})
afterEach(() => rmSync(folder, { recursive: true }))
const file = () => join(folder, '.claude/settings.json')

it('writes the rules where there are none, and finds them again', async () => {
  expect(await guard(folder)).toEqual([folder])
  const written = readFileSync(file(), 'utf8')
  expect(JSON.parse(written)).toEqual({ permissions: GUARD })
  await guard(folder)
  expect(readFileSync(file(), 'utf8')).toBe(written)
})

it('changes no settings of the user, and says what to add', async () => {
  mkdirSync(join(folder, '.claude'))
  const own = (permissions: object) =>
    writeFileSync(file(), JSON.stringify({ model: 'x', permissions }))
  own({ deny: GUARD.deny.slice(1), allow: ['Bash(ls)'] })
  const before = readFileSync(file(), 'utf8')
  const refusal = await guard(folder).then(String, String)
  expect(refusal).toContain(GUARD.deny[0])
  expect(refusal).not.toContain(GUARD.deny[1])
  expect(refusal).toContain(GUARD.ask[0])
  expect(readFileSync(file(), 'utf8')).toBe(before)
  own({ ...GUARD, allow: ['Bash(ls)'] })
  expect(await guard(folder)).toEqual([folder])
})

it('keeps all commands that let somebody see something from the agent', () => {
  for (const name of ['publish', 'invite', 'share', 'allow-comments'])
    expect(GUARD.deny).toContain(`Bash(*videocontrol-review ${name}*)`)
})

it('writes them at the top of the repository, too', async () => {
  await git(folder, ['init', '--quiet'])
  const video = join(folder, 'videos/boat')
  mkdirSync(video, { recursive: true })
  expect(await guard(video)).toEqual([video, folder])
  for (const place of [video, folder])
    expect(existsSync(join(place, '.claude/settings.json'))).toBe(true)
})
