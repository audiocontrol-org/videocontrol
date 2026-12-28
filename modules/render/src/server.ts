/** Serves the page, the scene and the scene's files with Vite. */
import { existsSync, realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from 'node:http'
import { basename, dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import type { SceneFiles } from '@videocontrol/scene'
import { errorMessage } from '@videocontrol/video-core'
import {
  createLogger,
  createServer,
  searchForWorkspaceRoot,
  type Logger,
  type Plugin,
} from 'vite'
import { listedPaths, sceneFilePath } from '@/files'
import { FILE_ROUTE, modulePath, pathInUrl } from '@/fileUrl'
import { settledWithin } from '@/limit'
import { listenLocally, ownOrigin } from '@/listen'
import { createSources, type Sources } from '@/sources'

/** This package's modules: its sources, or what was built from them. */
const MODULES = dirname(fileURLToPath(import.meta.url))
const SCENE_ID = 'virtual:videocontrol-scene'
/** In milliseconds. */
const LONGEST_CLOSE = 2000

/** The parts of a server that the plugin of a page may use. */
export interface SceneSite {
  readonly sceneFile: string
  /** Where Vite serves the page. */
  readonly page: string
  readonly problems: readonly string[]
  readonly allowFiles: SceneServer['allowFiles']
  readonly explain: Sources['explain']
  readonly onMissing: Sources['onMissing']
}

/** Which page of src/page a server is for, and what only that page needs. */
export interface PageKind {
  html: string
  /** Whether Vite takes note of files that change. */
  watch: boolean
  createPlugin?(site: SceneSite): Plugin
}

export const EXPORT_PAGE: PageKind = { html: 'index.html', watch: false }

export interface SceneServer {
  /** Where the scene really is. Its files are relative to this folder. */
  readonly sceneFile: string
  readonly origin: string
  readonly pageUrl: string
  /** Tells what is known of an error of the page, also after closing. */
  readonly explain: Sources['explain']
  /**
   * Sets which files of the scene can be loaded, which are none before. Only
   * the page runs the scene, so whoever opens the page has to pass this on.
   */
  allowFiles(files: SceneFiles): void
  /** All that the scene is made of: its modules and the files it lists. */
  ownFiles(): string[]
  close(): Promise<void>
}

/** Finds the scene for the page, and the "@/" imports of this package. */
function findModules(sceneFile: string): Plugin {
  return {
    name: 'videocontrol:modules',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id === SCENE_ID) return sceneFile
      if (id.startsWith('@/') && importer?.startsWith(MODULES + sep)) {
        return this.resolve(join(MODULES, id.slice(2)), importer)
      }
      return null
    },
  }
}

async function sendFile(
  sceneFile: string,
  allowed: ReadonlySet<string>,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const path = pathInUrl(request.url ?? '')
    if (!allowed.has(path)) {
      throw new Error(`The file "${path}" is not in the files of the scene`)
    }
    const place = sceneFilePath(sceneFile, path)
    if (!existsSync(place)) {
      throw new Error(`The file "${path}" of the scene is missing: ${place}`)
    }
    response.end(await readFile(place))
  } catch (error) {
    response.statusCode = 404
    response.setHeader('Content-Type', 'text/plain; charset=utf-8')
    response.end(errorMessage(error))
  }
}

/** Sends the scene's files as they are. Vite would change some of them. */
function sendFiles(sceneFile: string, allowed: ReadonlySet<string>): Plugin {
  return {
    name: 'videocontrol:files',
    configureServer: (vite) => () => {
      vite.middlewares.use(FILE_ROUTE, (request, response) => {
        void sendFile(sceneFile, allowed, request, response)
      })
    },
  }
}

/** What Vite says, without colors and without its own code and plugins. */
const readable = (message: string): string =>
  stripVTControlCharacters(message)
    .replace(/^(Internal server|Pre-transform) error: /, '')
    .split('\n')
    .filter((line) => !/^\s*(at|Plugin:) /.test(line))
    .join('\n')

/** Vite would start an editor for whoever asks. This comes before it. */
const refuseEditor: Plugin = {
  name: 'videocontrol:no-editor',
  configureServer(vite) {
    vite.middlewares.use('/__open-in-editor', (_request, response) => {
      response.writeHead(404).end()
    })
  },
}

function collecting(problems: string[]): Logger {
  return {
    ...createLogger('silent'),
    error: (message) => problems.push(readable(message)),
  }
}

/**
 * Answers only what this server's own page asks, or the user by an address. A
 * page of another origin could otherwise use the files of the scene and of its
 * project. A browser does not name the origin in every request, such as one for
 * a picture, but then it says how far away the page is.
 */
const forOwnPage =
  (answer: RequestListener): RequestListener =>
  (request, response) => {
    const { origin, 'sec-fetch-site': site } = request.headers
    const own = origin === undefined || origin === ownOrigin(request)
    if (own && site !== 'cross-site' && site !== 'same-site') {
      answer(request, response)
    } else {
      response.writeHead(403).end('This origin is not allowed')
    }
  }

export async function startServer(
  givenFile: string,
  { html, watch, createPlugin }: PageKind
): Promise<SceneServer> {
  if (!existsSync(givenFile)) {
    throw new Error(`There is no scene file ${givenFile}`)
  }
  // Vite names modules by their real place, and /tmp is a link on macOS
  const root = realpathSync(dirname(givenFile))
  const sceneFile = join(root, basename(givenFile))
  const page = modulePath(join(MODULES, 'page', html))
  // Throws for a folder that Vite cannot serve
  modulePath(sceneFile)
  const problems: string[] = []
  const allowed = new Set<string>()
  const sources = createSources(sceneFile, problems)
  const { plugin, explain, onMissing } = sources
  function allowFiles(files: SceneFiles): void {
    allowed.clear()
    for (const path of listedPaths(files)) allowed.add(path)
  }
  const vite = await createServer({
    configFile: false,
    envFile: false,
    publicDir: false,
    root,
    // Otherwise a missing file would be answered with a page
    appType: 'custom',
    customLogger: collecting(problems),
    plugins: [
      findModules(sceneFile),
      refuseEditor,
      sendFiles(sceneFile, allowed),
      plugin,
      createPlugin?.({
        sceneFile,
        page,
        problems,
        allowFiles,
        explain,
        onMissing,
      }),
    ],
    // Prepared packages would reload the page when Vite finds another one
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      // Vite cannot choose a free port, and its usual one may be in use
      middlewareMode: true,
      // A page is never changed in parts. The preview is loaded again
      hmr: false,
      ws: false,
      // By default, any page on this computer may read the answers
      cors: false,
      // A scene that is saved during an export must not change it halfway
      watch: watch ? {} : null,
      fs: { allow: [searchForWorkspaceRoot(root), MODULES] },
    },
  })
  try {
    const { origin, close } = await listenLocally(forOwnPage(vite.middlewares))
    return {
      sceneFile,
      origin,
      pageUrl: `${origin}${page}`,
      explain,
      allowFiles,
      ownFiles: () => [
        ...sources.files,
        ...[...allowed].map((path) => sceneFilePath(sceneFile, path)),
      ],
      async close() {
        await close()
        // Vite waits for all that it still works on. Nobody needs that now
        await settledWithin(vite.close(), LONGEST_CLOSE)
      },
    }
  } catch (error) {
    await vite.close()
    throw error
  }
}
