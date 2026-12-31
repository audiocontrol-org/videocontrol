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
  const { metafile } = await bundle('./door/door.tsx')
  const own = Object.keys(metafile.inputs)
    .filter((path) => /(^|\/)src\//.test(path))
    .map((path) => path.replace(/^.*src\//, ''))
  expect(own.sort()).toEqual(['door/door.tsx', 'door/goal.ts'])
  // Neither do the files beside the script
  for (const file of ['index.html', 'door.css', 'base.css'])
    expect(
      readFileSync(new URL(`./door/${file}`, import.meta.url), 'utf8')
    ).not.toMatch(
      /\b(rounds?|scenes?|storyboard|archive|comments?|director)\b/i
    )
})
