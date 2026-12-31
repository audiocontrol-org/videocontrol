/** Gives work a folder of its own, which is gone afterwards. */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export async function inNewFolder<Result>(
  work: (folder: string) => Promise<Result>
): Promise<Result> {
  const folder = await mkdtemp(join(tmpdir(), 'videocontrol-'))
  try {
    return await work(folder)
  } finally {
    await rm(folder, { recursive: true })
  }
}

/** Puts something into a file for as long as the work takes. */
export const withFile = <Result>(
  bytes: Uint8Array,
  work: (path: string) => Promise<Result>
): Promise<Result> =>
  inNewFolder(async (folder) => {
    const path = join(folder, 'file')
    await writeFile(path, bytes)
    return work(path)
  })
