import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { defineConfig } from 'tsup'

/** A page's own script is built, so its HTML has to name the built file. */
async function writePage(page: string, script: string): Promise<void> {
  const html = await readFile(`src/page/${page}`, 'utf8')
  const built = html.replace(`./${script}.ts`, `./${script}.js`)
  if (built === html) throw new Error(`${page} has no ./${script}.ts`)
  await writeFile(`dist/page/${page}`, built)
}

export default defineConfig([
  {
    // What Node runs
    entry: { index: 'src/index.ts', cli: 'src/cli.ts' },
    format: ['esm'],
    // Node cannot run the sources of these packages, which it would find here
    noExternal: [/^@videocontrol\//],
    dts: {
      entry: { index: 'src/index.ts' },
      compilerOptions: {
        composite: false,
        incremental: false,
        allowImportingTsExtensions: false,
      },
    },
  },
  {
    // What the browser runs. Vite serves it, and finds the packages itself, so
    // that the page and the animation share one copy of them
    entry: { main: 'src/page/main.ts', preview: 'src/page/preview.ts' },
    outDir: 'dist/page',
    format: ['esm'],
    // Vite provides the animation when it serves the page
    external: [/^virtual:/],
    async onSuccess() {
      await writePage('index.html', 'main')
      await writePage('preview.html', 'preview')
      await copyFile('src/page/preview.css', 'dist/page/preview.css')
    },
  },
])
