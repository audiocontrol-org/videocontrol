import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { ENTRY_TYPES, readNewEntry } from '@/entries'
import { readPolicy } from '@/policy'

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const blocks = (language: string) =>
  [...readme.matchAll(new RegExp('```' + language + '\\n([^]*?)```', 'g'))].map(
    ([, code]) => code
  )

it('shows one entry of each kind, and each can be read', () => {
  const types = blocks('json').map(
    (code) => readNewEntry(code, 'README.md').type
  )
  expect([...types].sort()).toEqual([...ENTRY_TYPES].sort())
})

it('shows an agreement that can be read', () => {
  const [agreement] = blocks('markdown')
  expect(readPolicy(agreement, 'oars-rest.md').name).toBe('oars-rest')
})
