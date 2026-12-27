import { readFile, writeFile } from 'node:fs/promises'
import { defineConfig } from 'tsup'

/** The page's own script is built, so its HTML has to name the built file. */
async function writePage(): Promise<void> {
  const html = await readFile('src/page/index.html', 'utf8')
  const built = html.replace('./main.ts', './main.js')
  if (built === html) throw new Error('src/page/index.html has no ./main.ts')
  await writeFile('dist/page/index.html', built)
}

export default defineConfig({
  entry: { index: 'src/index.ts', 'page/main': 'src/page/main.ts' },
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
  onSuccess: writePage,
})
