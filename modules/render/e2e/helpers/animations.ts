import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const EXAMPLE = fileURLToPath(
  new URL('../../../../examples/crossing/animation.ts', import.meta.url)
)

/** In the package, so that the animations find what they import. Git ignores it. */
export const PARENT = fileURLToPath(new URL('../.tmp', import.meta.url))

/** The changes for an animation that takes at least so many milliseconds for a picture. */
export const slowed = (milliseconds: string): string => `{
  create(stage) {
    const draw = crossing.create(stage)
    return (time) => {
      const end = performance.now() + (${milliseconds})
      draw(time)
      while (performance.now() < end);
    }
  }
}`

export interface AnimationFolder {
  readonly path: string
  /** Writes an animation file and returns its path. */
  write(name: string, code: string): string
  /**
   * An animation file with the example animation, apart from the given changes. They are
   * the code of an object, and may use "crossing" and what the animation package
   * exports as "animations".
   */
  change(name: string, changes: string): string
  remove(): void
}

export function createAnimationFolder(name = 'animations-'): AnimationFolder {
  mkdirSync(PARENT, { recursive: true })
  const path = mkdtempSync(join(PARENT, name))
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
        `import * as animations from '@videocontrol/animation'
import example from '${toExample}/animation'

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
void animations
`
      ),
    remove: () => rmSync(path, { recursive: true, force: true }),
  }
}
