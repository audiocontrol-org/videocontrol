import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const EXAMPLE = fileURLToPath(
  new URL('../../../../examples/crossing/scene.ts', import.meta.url)
)

/** In the package, so that the scenes find what they import. Git ignores it. */
export const PARENT = fileURLToPath(new URL('../.tmp', import.meta.url))

export interface SceneFolder {
  readonly path: string
  /** Writes a scene file and returns its path. */
  write(name: string, code: string): string
  /**
   * A scene file with the example scene, apart from the given changes. They are
   * the code of an object, and may use "crossing" and what the scene package
   * exports as "scenes".
   */
  change(name: string, changes: string): string
  remove(): void
}

export function createSceneFolder(): SceneFolder {
  mkdirSync(PARENT, { recursive: true })
  const path = mkdtempSync(join(PARENT, 'scenes-'))
  const toExample = relative(path, dirname(EXAMPLE))

  function write(name: string, code: string): string {
    const file = join(path, `${name}.ts`)
    writeFileSync(file, code)
    return file
  }

  return {
    path,
    write,
    change: (name, changes) =>
      write(
        name,
        `import * as scenes from '@videocontrol/scene'
import example from '${toExample}/scene'

const there = (path: string) => '${toExample}/' + path
const { sound, words, fonts, images } = example.files
const crossing = {
  ...example,
  files: {
    sound: there(sound),
    words: there(words ?? ''),
    fonts: { Jost: there(fonts.Jost) },
    images,
  },
}
export default { ...crossing, ...(${changes}) }
void scenes
`
      ),
    remove: () => rmSync(path, { recursive: true, force: true }),
  }
}
