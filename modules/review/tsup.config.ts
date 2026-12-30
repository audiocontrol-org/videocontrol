import { copyFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Options } from 'tsup'

const FONT = dirname(
  createRequire(import.meta.url).resolve(
    '@fontsource-variable/archivo/package.json'
  )
)

/** What the page needs besides its script, and where it comes from. */
const FILES: Readonly<Record<string, string>> = {
  'index.html': 'src/pages/index.html',
  'page.css': 'src/pages/page.css',
  'map.css': 'src/pages/map.css',
  'video.css': 'src/pages/video.css',
  'round.css': 'src/pages/round.css',
  'icon.svg': 'src/pages/icon.svg',
  'archivo.woff2': join(FONT, 'files/archivo-latin-standard-normal.woff2'),
  'archivo-LICENSE': join(FONT, 'LICENSE'),
}

const builds: Options[] = [
  {
    // What Node runs
    entry: { index: 'src/index.ts', cli: 'src/cli.ts' },
    format: ['esm'],
    // Nobody who installs this package has the ones that are only used here
    noExternal: [/^@videocontrol\//],
    dts: {
      entry: { index: 'src/index.ts' },
      resolve: [/^@videocontrol\//],
      compilerOptions: { allowImportingTsExtensions: false },
    },
  },
  {
    // What the browser runs, all in one file
    entry: { page: 'src/pages/page.tsx' },
    outDir: 'dist/page',
    format: ['esm'],
    platform: 'browser',
    minify: true,
    noExternal: [/./],
    define: { 'process.env.NODE_ENV': '"production"' },
    async onSuccess() {
      await mkdir('dist/page', { recursive: true })
      for (const [name, from] of Object.entries(FILES))
        await copyFile(from, join('dist/page', name))
    },
  },
]

export default builds
