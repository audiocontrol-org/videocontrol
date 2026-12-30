import {
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { keyFor } from '@/keys'

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'keys-'))
})
afterEach(() => rmSync(folder, { recursive: true }))

it('makes one key for each site, and keeps it for this user only', async () => {
  const inside = join(folder, 'config')
  const key = await keyFor(inside, 'netlify', 'a-site')
  expect(key).toMatch(/^[0-9a-f]{64}$/)
  expect(await keyFor(inside, 'netlify', 'a-site')).toBe(key)
  expect(await keyFor(inside, 'netlify', 'another')).not.toBe(key)
  const [file] = readdirSync(inside)
  expect(statSync(join(inside, file)).mode & 0o777).toBe(0o600)
  expect(statSync(inside).mode & 0o777).toBe(0o700)
})

it('names its file whatever the site is called', async () => {
  await keyFor(folder, 'netlify', '../../x/y')
  expect(readdirSync(folder)).toHaveLength(1)
})

it('does not use a file that holds something else, and does not show it', async () => {
  await keyFor(folder, 'netlify', 'a')
  const [file] = readdirSync(folder)
  writeFileSync(join(folder, file), 'half a k')
  const read = keyFor(folder, 'netlify', 'a')
  await expect(read).rejects.toThrow(file)
  await expect(read).rejects.not.toThrow('half a k')
})
