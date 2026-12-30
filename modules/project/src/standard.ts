/** The standard set that we recommend, and comparing a project with it. */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fingerprint, readPolicy, type Policy } from './policy'

/** The version of the set in this package. */
const STANDARD = 1

export interface PolicyFile {
  policy: Policy
  text: string
}

export interface StandardSet {
  version: number
  process: readonly PolicyFile[]
  creative: readonly PolicyFile[]
}

export interface Difference {
  name: string
  what: 'new' | 'different' | 'gone'
}

// The same from src and from dist
const FOLDER = fileURLToPath(new URL('../standard', import.meta.url))

/** Reads all policies in a folder, in the order of their names. */
export async function readPolicies(folder: string): Promise<PolicyFile[]> {
  const names = (await readdir(folder)).filter((name) => name.endsWith('.md'))
  return Promise.all(
    names.sort().map(async (name) => {
      const file = join(folder, name)
      const text = await readFile(file, 'utf8')
      return { policy: readPolicy(text, file), text }
    })
  )
}

export async function readStandard(): Promise<StandardSet> {
  const [process, creative] = await Promise.all([
    readPolicies(join(FOLDER, 'process')),
    readPolicies(join(FOLDER, 'creative')),
  ])
  return { version: STANDARD, process, creative }
}

/** What a policy says, wherever it was taken from. */
const saying = (policy: Policy): string =>
  fingerprint({ ...policy, from: undefined })

/**
 * What a newer set would change in a project. Creative policies are offered in
 * conversation, so a new one is no difference.
 */
export function compareWithStandard(
  own: readonly Policy[],
  { version, process, creative }: StandardSet,
  leftOut: ReadonlySet<string>
): readonly Difference[] {
  const set = new Map(
    [...process, ...creative].map(({ policy }) => [policy.name, policy])
  )
  const names = new Set(own.map(({ name }) => name))
  const older = own.filter(({ from }) => from !== undefined && from < version)
  return [
    ...older.flatMap((policy): Difference[] => {
      const { name } = policy
      const theirs = set.get(name)
      if (!theirs) return [{ name, what: 'gone' }]
      return saying(theirs) === saying(policy)
        ? []
        : [{ name, what: 'different' }]
    }),
    ...process
      .filter(({ policy: { name } }) => !names.has(name) && !leftOut.has(name))
      .map(({ policy: { name } }): Difference => ({ name, what: 'new' })),
  ]
}
