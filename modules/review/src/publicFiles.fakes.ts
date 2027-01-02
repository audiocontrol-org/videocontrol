/** A place for public files, in memory, for tests. */
import { readFileSync } from 'node:fs'
import { fileFrom, NOTHING, say, sendNamed } from '@/answers'
import type { PublicFiles } from '@/drivers/files'
import { FILE_TYPES } from '@/types'

export interface FakeFiles extends PublicFiles {
  readonly kept: Map<string, { bytes: Uint8Array; type: string }>
  /** The keys that were sent, in order. */
  readonly sent: string[]
  /** Called before each upload. Throws to break off there. */
  beforePut: (key: string) => void
  /** Whether it answers at all. */
  answers: boolean
}

export function fakeFiles(address = 'https://files.test'): FakeFiles {
  const reach = () => {
    if (!files.answers) throw new Error('The bucket does not answer')
  }
  const files: FakeFiles = {
    ...{ id: 'a bucket', address, kept: new Map(), sent: [] },
    ...{ beforePut: () => undefined, answers: true },
    async put(key, path, type) {
      reach()
      files.beforePut(key)
      files.sent.push(key)
      files.kept.set(key, { bytes: readFileSync(path), type })
    },
    async list(prefix) {
      reach()
      return [...files.kept.keys()].filter((key) => key.startsWith(prefix))
    },
    async delete(key) {
      reach()
      files.kept.delete(key)
    },
    async ask(request) {
      const key = new URL(request.url).pathname.slice(1)
      const found = files.kept.get(key)
      return found
        ? sendNamed(key, fileFrom(found.bytes), FILE_TYPES, request)
        : say(404, NOTHING)
    },
  }
  return files
}
