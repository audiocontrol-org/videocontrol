import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { defineConfig } from 'tsup'

/** A page's own script is built, so its HTML has to name the built file. */
async function writePage(page: string, script: string): Promise<void> {
  const html = await readFile(`src/page/${page}`, 'utf8')
  const built = html.replace(`./${script}.ts`, `./${script}.js`)
  if (built === html) throw new Error(`${page} has no ./${script}.ts`)
  await writeFile(`dist/page/${page}`, built)
}

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'page/main': 'src/page/main.ts',
    'page/preview': 'src/page/preview.ts',
  },
  format: ['esm'],
  clean: true,
  // Vite provides the scene when it serves the page
  external: [/^virtual:/],
  dts: {
    entry: { index: 'src/index.ts' },
    compilerOptions: {
      composite: false,
      incremental: false,
      allowImportingTsExtensions: false,
    },
  },
  async onSuccess() {
    await writePage('index.html', 'main')
    await writePage('preview.html', 'preview')
    await copyFile('src/page/preview.css', 'dist/page/preview.css')
  },
})
