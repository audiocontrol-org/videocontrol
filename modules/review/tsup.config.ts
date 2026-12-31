import { copyFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Options } from 'tsup'

const FONT = dirname(
  createRequire(import.meta.url).resolve(
    '@fontsource-variable/archivo/package.json'
  )
)

type Files = Readonly<Record<string, string>>

/** What both kinds of pages need, and where it comes from. */
const SHARED: Files = {
  'base.css': 'src/door/base.css',
  'icon.svg': 'src/door/icon.svg',
  'archivo.woff2': join(FONT, 'files/archivo-latin-standard-normal.woff2'),
  'archivo-LICENSE': join(FONT, 'LICENSE'),
}

/** What the review needs besides its script. */
const PAGE: Files = {
  ...SHARED,
  'index.html': 'src/pages/index.html',
  'page.css': 'src/pages/page.css',
  'map.css': 'src/pages/map.css',
  'video.css': 'src/pages/video.css',
  'round.css': 'src/pages/round.css',
}

/** All that somebody gets who is not logged in. */
const DOOR: Files = {
  ...SHARED,
  'index.html': 'src/door/index.html',
  'door.css': 'src/door/door.css',
}

/** What the browser runs, all in one file, with the files beside it. */
const forBrowser = (name: string, entry: string, files: Files): Options => ({
  entry: { [name]: entry },
  outDir: `dist/${name}`,
  format: ['esm'],
  platform: 'browser',
  minify: true,
  noExternal: [/./],
  define: { 'process.env.NODE_ENV': '"production"' },
  async onSuccess() {
    await mkdir(`dist/${name}`, { recursive: true })
    for (const [file, from] of Object.entries(files))
      await copyFile(from, join('dist', name, file))
  },
})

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
    // What runs where a review is online. That has no files, only this one
    entry: { gate: 'src/drivers/netlify/edge.ts' },
    outDir: 'dist/gate',
    format: ['esm'],
    platform: 'browser',
    target: 'es2022',
    minify: true,
    noExternal: [/./],
    esbuildPlugins: [
      {
        name: 'process',
        // Netlify knows it only by its full name
        setup: ({ onResolve }) =>
          onResolve({ filter: /^process$/ }, () => ({
            ...{ path: 'node:process', external: true },
          })),
      },
    ],
  },
  forBrowser('page', 'src/pages/page.tsx', PAGE),
  forBrowser('door', 'src/door/door.tsx', DOOR),
]

export default builds
