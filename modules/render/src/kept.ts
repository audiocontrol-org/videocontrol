/**
 * Keeps the sheets of finished pictures on this computer, so that the next video
 * lays only those that are new. A picture is known by all that it is made of, so
 * whatever changes it gives it another name, and nothing has to be thrown away.
 */
import {
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  utimes,
  writeFile,
} from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import type { AnimationFiles } from '@videocontrol/animation'
import { fingerprintOf, ifThere, writeWhole } from '@videocontrol/command'
import { errorMessage } from '@videocontrol/video-core'
import type { Plugin } from 'vite'
import { readUpTo } from '@/body'
import { animationFilePath, nearestAbove } from '@/files'
import { KEPT_ROUTE } from '@/keptRoute'
import type { AnimationServer } from '@/server'

export interface Kept {
  /** A picture as a PNG file, or nothing if there is none of this name. */
  read(name: string): Promise<Buffer | undefined>
  write(name: string, picture: Buffer): Promise<void>
}

/** In bytes. A song's worth of pictures is a little more than half of it. */
const MOST = 10e9
/** In bytes. More than a picture of 8K can take. */
const LARGEST = 200e6

const NAME = /^[0-9a-f]{64}$/
const OWN_FILE = /^[0-9a-f]{64}(\.unfinished-\d+)?\.png$/

/** Where the pictures for an animation are, or nothing if it has no packages. */
export async function keptFolder(
  animationFile: string
): Promise<string | undefined> {
  const packages = await nearestAbove(dirname(resolve(animationFile)), [
    'node_modules',
  ])
  return packages && join(packages, '.cache', 'videocontrol')
}

/** Removes what was not used for longest, until the rest is small enough. */
async function tidy(folder: string, most: number): Promise<void> {
  const names = (await readdir(folder)).filter((name) => OWN_FILE.test(name))
  const files = await Promise.all(
    names.map(async (name) => {
      const path = join(folder, name)
      const { size, mtimeMs } = await stat(path)
      return { path, size, used: mtimeMs }
    })
  )
  let total = 0
  for (const { path, size } of files.sort((a, b) => b.used - a.used)) {
    total += size
    if (total > most) await rm(path, { force: true })
  }
}

export async function openKept(folder: string, most = MOST): Promise<Kept> {
  await mkdir(folder, { recursive: true })
  await tidy(folder, most)

  function pathOf(name: string): string {
    if (!NAME.test(name)) throw new Error(`"${name}" is no name of a picture`)
    return join(folder, `${name}.png`)
  }

  return {
    async read(name) {
      const path = pathOf(name)
      const picture = await ifThere(readFile(path))
      const now = new Date()
      if (picture) await utimes(path, now, now)
      return picture
    },
    async write(name, picture) {
      await writeWhole(pathOf(name), (unfinished) =>
        writeFile(unfinished, picture)
      )
    },
  }
}

/**
 * Words for all that lays sheets: our code, the browser, and the fonts by their
 * names. The animation's own code is not in them, because what it has laid is
 * compared instead.
 */
export async function makerOf(
  {
    animationFile,
    otherCode,
  }: Pick<AnimationServer, 'animationFile' | 'otherCode'>,
  { fonts }: AnimationFiles,
  browser: string
): Promise<string> {
  const code = await Promise.all(otherCode().map(fingerprintOf))
  const letters = await Promise.all(
    Object.entries(fonts).map(async ([name, path]) => [
      name,
      // The page says it better if a font is missing
      await ifThere(fingerprintOf(animationFilePath(animationFile, path))),
    ])
  )
  return JSON.stringify([browser, code.sort(), letters])
}

async function answer(
  kept: Kept,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  // Vite has taken the route away from the address
  const name = (request.url ?? '').slice(1)
  if (request.method === 'GET') {
    const picture = await kept.read(name)
    response.writeHead(picture ? 200 : 204).end(picture)
    return
  }
  const picture = await readUpTo(LARGEST, request)
  if (!picture) throw new Error('The picture is too large to be kept')
  await kept.write(name, picture)
  response.writeHead(204).end()
}

/** Gives the page the pictures that are kept, and takes new ones from it. */
export const keptPictures = (kept: Kept): Plugin => ({
  name: 'videocontrol:kept',
  configureServer(vite) {
    vite.middlewares.use(KEPT_ROUTE, (request, response) => {
      answer(kept, request, response).catch((error: unknown) => {
        response.writeHead(500).end(errorMessage(error))
      })
    })
  },
})
