/** Policies for tests. */
import type { Policy } from '@/policy'

export const policyOf = (
  parts: Partial<Policy> & { name: string }
): Policy => ({
  title: 'The oars rest',
  kind: 'process',
  stages: ['making'],
  questions: [],
  settings: {},
  intent: 'Nobody has to row any more.',
  practice: undefined,
  ...parts,
})
