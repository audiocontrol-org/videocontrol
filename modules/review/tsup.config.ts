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
  'film.css': 'src/film/film.css',
  'icon.svg': 'src/door/icon.svg',
  'archivo.woff2': join(FONT, 'files/archivo-latin-standard-normal.woff2'),
  'archivo-LICENSE': join(FONT, 'LICENSE'),
}

/** What the review needs besides its script. */
const PAGE: Files = {
  ...SHARED,
  'bar.css': 'src/door/bar.css',
  'index.html': 'src/pages/index.html',
  'page.css': 'src/pages/page.css',
  'map.css': 'src/pages/map.css',
  'video.css': 'src/pages/video.css',
  'round.css': 'src/pages/round.css',
  'picture.css': 'src/pages/picture.css',
  'scrapbook.css': 'src/pages/scrapbook.css',
}

/** All that somebody gets above the videos, and what friends get. */
const DOOR: Files = {
  ...SHARED,
  'index.html': 'src/door/index.html',
  'door.css': 'src/door/door.css',
  'bar.css': 'src/door/bar.css',
  'videos.html': 'src/door/videos.html',
  'videos.css': 'src/door/videos.css',
  'watch.html': 'src/door/watch.html',
  'watch.css': 'src/door/watch.css',
  'notice.html': 'src/door/notice.html',
}

/** What the browser runs, one file for each page, with the files beside it. */
const forBrowser = (name: string, entry: Files, files: Files): Options => ({
  entry,
  outDir: `dist/${name}`,
  format: ['esm'],
  platform: 'browser',
  minify: true,
  splitting: false,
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
  forBrowser('page', { page: 'src/pages/page.tsx' }, PAGE),
  forBrowser(
    'door',
    {
      door: 'src/door/door.tsx',
      videos: 'src/door/videos.tsx',
      watch: 'src/door/watch.tsx',
    },
    DOOR
  ),
]

export default builds
