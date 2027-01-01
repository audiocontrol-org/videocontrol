import {
  copyFileSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { crc32 } from 'node:zlib'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { openFrames } from '@/browser'
import {
  createAnimationFolder,
  EXAMPLE,
  type AnimationFolder,
} from '@/e2e/helpers/animations'
import { sha256 } from '@/e2e/helpers/hash'

/** Two pictures with the same sheets, and one with others. */
const PICTURES = [100, 101, 104]

let folder: AnimationFolder
let keep: string
beforeAll(() => {
  folder = createAnimationFolder('kept-')
  keep = join(folder.path, 'pictures')
})
afterAll(() => folder.remove())

const kept = (): string[] => readdirSync(keep).sort()

async function drawn(file: string, options: { keep?: string } = {}) {
  const source = await openFrames(file, options)
  try {
    const hashes: string[] = []
    for (const n of PICTURES) hashes.push(sha256(await source.frame(n)))
    return hashes
  } finally {
    await source.close()
  }
}

/** The example in stop motion, with a sheet on top in this color. */
const withSheet = (color: string, more = '') => `{
  create(stage) {
    const draw = crossing.create(stage)
    return (time) => {
      draw(animations.stepped(time, 12))
      const look = { color: '${color}', lift: 1, glow: 0 }
      stage.paper.sheet({ limbs: [animations.disc(900, 300, 40)] }, look)
    }
  },
  ${more}
}`

it('shows the same pictures, whether their sheets are kept or laid', async () => {
  const file = folder.change('same', withSheet('#00ff00'))
  const plain = await drawn(file)
  expect(await drawn(file, { keep })).toEqual(plain)
  const names = kept()
  expect(names).toHaveLength(2)
  expect(await drawn(file, { keep })).toEqual(plain)
  expect(kept()).toEqual(names)

  // Really taken from there: with another picture in its place, that one shows
  const [one, other] = names.map((name) => join(keep, name))
  copyFileSync(one, other)
  expect(await drawn(file, { keep })).not.toEqual(plain)
  rmSync(keep, { recursive: true })
})

it('keeps none for what changes only the film, and a new one for a sheet', async () => {
  const red = folder.change('red', withSheet('#ff0000'))
  const plain = await drawn(red, { keep })
  const names = kept()

  const film = folder.change('film', withSheet('#ff0000', 'effects: []'))
  const withoutFilm = await drawn(film, { keep })
  expect(kept()).toEqual(names)
  expect(withoutFilm).toEqual(await drawn(film))
  expect(withoutFilm).not.toEqual(plain)

  const blue = folder.change('blue', withSheet('#0000ff'))
  expect(await drawn(blue, { keep })).toEqual(await drawn(blue))
  expect(kept()).toHaveLength(2 * names.length)
  rmSync(keep, { recursive: true })
})

it('lays the sheets again when a font has other letters', async () => {
  const setFont = (weight: number) =>
    copyFileSync(
      join(
        dirname(EXAMPLE),
        `node_modules/@fontsource/jost/files/jost-latin-${weight}-normal.woff2`
      ),
      join(folder.path, 'font.woff2')
    )
  const file = folder.change(
    'font',
    // In fixed places, because a measured word would also move its letters
    `{
      files: { ...crossing.files, fonts: { Jost: 'font.woff2' } },
      create: ({ paper }) => () => {
        const lamp = { x: 640, y: 300, reach: 500, power: 1, tint: [0, 0, 0] }
        const look = { color: '#335577', light: [1, 1, 1], font: 'Jost', size: 200 }
        const letter = { char: 'B', x: 640, y: 400, degrees: 0, light: 1 }
        paper.begin('#112233', lamp, 0)
        paper.letters({ poly: [[0, 0], [1280, 0], [1280, 720]] }, look, [letter])
      },
    }`
  )
  setFont(500)
  const thin = await drawn(file, { keep })
  setFont(700)
  const thick = await drawn(file, { keep })
  expect(thick).not.toEqual(thin)
  expect(thick).toEqual(await drawn(file))
  rmSync(keep, { recursive: true })
})

/** The same picture as a much larger file, with bytes in it that nobody reads. */
function enlarge(path: string, bytes: number): void {
  const png = readFileSync(path)
  const type = Buffer.from('fiLl')
  const chunk = Buffer.concat([
    Buffer.alloc(4),
    type,
    Buffer.alloc(bytes),
    Buffer.alloc(4),
  ])
  chunk.writeUInt32BE(bytes, 0)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4)
  // After the signature and the header
  const head = 33
  writeFileSync(
    path,
    Buffer.concat([png.subarray(0, head), chunk, png.subarray(head)])
  )
}

it('reads more kept pictures than the browser could hold at once', async () => {
  const file = folder.change('many', withSheet('#00ff00'))
  const plain = await drawn(file, { keep })
  for (const name of kept()) enlarge(join(keep, name), 60e6)

  const source = await openFrames(file, { keep })
  try {
    // 6 GB in all, and the browser gives up at a little more than 4
    for (let i = 0; i < 50; i++) {
      expect(sha256(await source.frame(100))).toBe(plain[0])
      expect(sha256(await source.frame(104))).toBe(plain[2])
    }
  } finally {
    await source.close()
  }
  rmSync(keep, { recursive: true })
})
