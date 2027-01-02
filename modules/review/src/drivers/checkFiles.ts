/** Asks for files at their public addresses, as anybody would. */
import type { StoredFile } from '@/answers'
import { must } from '@/drivers/finding'
import type { PublicFiles } from '@/drivers/files'
import type { Addresses } from '@/publicFiles'

export const bytesOf = async (from: Response): Promise<Uint8Array> =>
  new Uint8Array(await from.arrayBuffer())

export const same = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length &&
  one.every((byte, index) => byte === other[index])

/** Asks for a few bytes in the middle, as a player does after a jump. */
export async function checkMiddle(
  name: string,
  built: StoredFile,
  askFor: (range: string) => Promise<Response>
): Promise<void> {
  const first = Math.floor(built.size / 2)
  const last = first + 9
  const part = await askFor(`bytes=${first}-${last}`)
  if (part.status !== 206) {
    await part.body?.cancel()
    throw new Error(
      `${name} cannot begin in the middle, but answered ${part.status}`
    )
  }
  // It may end with the piece that it begins in
  const got = await bytesOf(part)
  const own = await bytesOf(new Response(built.read({ first, last })))
  must(
    got.length > 0 && same(got, own.subarray(0, got.length)),
    `${name} is another one in the middle`
  )
}

/**
 * Throws if one of these files cannot be opened at its address, or if the place
 * tells which files it has.
 */
export async function checkFiles(
  files: PublicFiles,
  addresses: Addresses,
  built: ReadonlyMap<string, StoredFile>
): Promise<void> {
  for (const [id, file] of built) {
    if (!Object.hasOwn(addresses, id)) throw new Error(`No address for ${id}`)
    const at = addresses[id]
    await checkMiddle(at, file, (range) =>
      files.ask(new Request(at, { headers: { range } }))
    )
  }
  const folders = new Set(
    Object.values(addresses).map((at) => new URL(at).pathname.split('/')[1])
  )
  for (const path of ['/', '/?list-type=2']) {
    const at = `${files.address}${path}`
    const text = await (await files.ask(new Request(at))).text()
    must(
      ![...folders].some((folder) => text.includes(folder)),
      `${at} lists the files that are there`
    )
  }
}
