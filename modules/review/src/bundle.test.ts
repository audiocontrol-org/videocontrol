import { builtinModules } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { expect, it } from 'vitest'

const isOfNode = (path: string) =>
  path.startsWith('node:') || builtinModules.includes(path)

/** What a bundle still wants from outside, with the modules that ask for it. */
async function wantedBy(entry: string): Promise<readonly string[]> {
  const { metafile } = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    ...{ bundle: true, write: false, metafile: true, format: 'esm' },
    ...{ platform: 'browser', logLevel: 'silent' },
    external: ['node:*', ...builtinModules],
  })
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
