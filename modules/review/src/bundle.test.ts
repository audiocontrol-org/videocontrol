import { readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { expect, it } from 'vitest'

const isOfNode = (path: string) =>
  path.startsWith('node:') || builtinModules.includes(path)

const bundle = (entry: string) =>
  build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    ...{ bundle: true, write: false, metafile: true, format: 'esm' },
    ...{ platform: 'browser', logLevel: 'silent' },
    external: ['node:*', ...builtinModules],
  })

/** What a bundle still wants from outside. */
async function wantedBy(entry: string): Promise<readonly string[]> {
  const { metafile } = await bundle(entry)
  const [output] = Object.values(metafile.outputs)
  return output.imports.map(({ path }) => path)
}

it('runs the gate without Node', async () => {
  for (const entry of ['./gate.ts', './online.ts']) {
    const wanted = await wantedBy(entry)
    expect(wanted.filter(isOfNode)).toEqual([])
    expect(wanted).toEqual([])
  }
})

it('needs nothing at Netlify but what is there', async () => {
  // The build gives it its full name
  expect(await wantedBy('./drivers/netlify/edge.ts')).toEqual(['process'])
})

it('tells a stranger nothing of what the review is made of', async () => {
  const ownOf = async (entry: string) => {
    const { metafile } = await bundle(entry)
    return Object.keys(metafile.inputs)
      .filter((path) => /(^|\/)src\//.test(path))
      .map((path) => path.replace(/^.*src\//, ''))
      .sort()
  }
  expect(await ownOf('./door/door.tsx')).toEqual([
    'door/door.tsx',
    'door/goal.ts',
    'door/mount.ts',
    'door/visitor.ts',
  ])
  expect(await ownOf('./door/videos.tsx')).toEqual([
    ...['door/Bar.tsx', 'door/LoggedIn.tsx', 'door/cover.ts', 'door/goal.ts'],
    'door/mount.ts',
    ...['door/videos.tsx', 'door/visitor.ts', 'videosHere.ts'],
  ])
  expect(await ownOf('./door/watch.tsx')).toEqual([
    ...['door/mount.ts', 'door/watch.tsx', 'film/Film.tsx', 'film/clock.ts'],
  ])
  // Neither do the files beside the scripts
  const beside = ['door/index.html', 'door/videos.html', 'door/door.css']
  beside.push('door/bar.css', 'door/videos.css')
  const forFriends = [
    ...['door/watch.html', 'door/watch.css', 'door/notice.html'],
    ...['door/base.css', 'film/film.css'],
  ]
  const textOf = (path: string) =>
    readFileSync(new URL(path, import.meta.url), 'utf8')
  for (const file of [...beside, ...forFriends])
    expect(textOf(`./${file}`)).not.toMatch(
      /\b(rounds?|scenes?|storyboard|archive|comments?|director)\b/i
    )
  // Friends do not even hear that there is a review
  for (const file of forFriends)
    expect(textOf(`./${file}`)).not.toMatch(/review|log ?in|map/i)
})
