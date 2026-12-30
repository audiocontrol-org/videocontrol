import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { runNetlify } from '@/drivers/netlify/outside'

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'command-'))
  vi.stubEnv('PATH', `${folder}:/bin`)
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(folder, { recursive: true })
})
const pretend = (script: string) => {
  writeFileSync(join(folder, 'netlify'), `#!/bin/sh\n${script}\n`)
  chmodSync(join(folder, 'netlify'), 0o755)
}

it('returns what the command prints', async () => {
  pretend('echo "$1 $2"')
  expect(await runNetlify(['a', 'b c'], folder)).toBe('a b c\n')
})

it('says how to get the command', async () => {
  await expect(runNetlify(['api'], folder)).rejects.toThrow('npm install')
})

it('says what went wrong, and not all that was asked', async () => {
  pretend('echo " ›   Error: Not logged in" >&2; exit 1')
  const failed = runNetlify(['api', 'getSite', '--data', 'long'], folder)
  await expect(failed).rejects.toThrow('Error: Not logged in')
  await expect(failed).rejects.not.toThrow('long')
  pretend('echo " ›   JSONHTTPError: Not Found" >&2; exit 1')
  await expect(runNetlify(['api'], folder)).rejects.toThrow('does not know')
  await expect(runNetlify(['deploy'], folder)).rejects.not.toThrow('does not')
})

it('does not wait for somebody to type', async () => {
  pretend('read answer; echo "asked $answer"')
  expect(await runNetlify(['deploy'], folder)).toBe('asked \n')
})
