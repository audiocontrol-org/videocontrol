/** Keys to reviews that are online. They never lie in the project. */
import { chmod, mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { readIfThere, writeWhole } from '@videocontrol/command'
import { randomKey } from '@/store'

export const keysFolder = (
  environment: Readonly<Record<string, string | undefined>>
): string =>
  join(
    environment.XDG_CONFIG_HOME ?? join(homedir(), '.config'),
    'videocontrol',
    'keys'
  )

export const keyFileFor = (
  folder: string,
  driver: string,
  site: string
): string => join(folder, `${encodeURIComponent(`${driver} ${site}`)}.key`)

/** The key to a site. Makes one if there is none yet. */
export async function keyFor(
  folder: string,
  driver: string,
  site: string
): Promise<string> {
  const file = keyFileFor(folder, driver, site)
  const found = (await readIfThere(file))?.trim()
  if (found !== undefined) {
    if (/^[0-9a-f]{64}$/.test(found)) return found
    throw new Error(`${file} does not hold a key`)
  }
  await mkdir(folder, { recursive: true, mode: 0o700 })
  await chmod(folder, 0o700)
  const key = randomKey()
  await writeWhole(file, (unfinished) =>
    writeFile(unfinished, `${key}\n`, { mode: 0o600 })
  )
  return key
}
