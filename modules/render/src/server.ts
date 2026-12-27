/** Serves the page, the scene and the scene's files with Vite. */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from 'node:http'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import type { Scene } from '@videocontrol/scene'
import { errorMessage } from '@videocontrol/video-core'
import {
  createLogger,
  createServer,
  searchForWorkspaceRoot,
  type Logger,
  type Plugin,
  type ViteDevServer,
} from 'vite'
import { listedPaths, sceneFilePath } from '@/files'
import { FILE_ROUTE, modulePath, pathInUrl } from '@/fileUrl'
import { listenLocally, ownOrigin } from '@/listen'

/** This package's modules: its sources, or what was built from them. */
const MODULES = dirname(fileURLToPath(import.meta.url))
const SCENE_ID = 'virtual:videocontrol-scene'

export interface SceneServer {
  readonly origin: string
  readonly pageUrl: string
  /** What Vite could not load so far, such as a scene with a syntax error. */
  readonly problems: readonly string[]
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

/**
 * The files that the scene lists now. Its module runs in Node for this, but no
 * more than that: a scene draws only in the page.
 */
async function listedFiles(
  vite: ViteDevServer,
  sceneFile: string
): Promise<string[]> {
  const { default: scene }: { default?: Scene } =
    await vite.ssrLoadModule(sceneFile)
  return scene ? listedPaths(scene.files) : []
}

async function sendFile(
  vite: ViteDevServer,
  sceneFile: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const path = pathInUrl(request.url ?? '')
    const place = sceneFilePath(sceneFile, path)
    if (!(await listedFiles(vite, sceneFile)).includes(path)) {
      throw new Error(`The file "${path}" is not in the files of the scene`)
    }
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
function sendFiles(sceneFile: string): Plugin {
  return {
    name: 'videocontrol:files',
    configureServer: (vite) => () => {
      vite.middlewares.use(FILE_ROUTE, (request, response) => {
        void sendFile(vite, sceneFile, request, response)
      })
    },
  }
}

function collecting(problems: string[]): Logger {
  return {
    ...createLogger('silent'),
    error: (message) => problems.push(stripVTControlCharacters(message)),
  }
}

/**
 * Answers only what this server's own page asks. A page of another origin could
 * otherwise read the files of the scene and of its project.
 */
const forOwnPage =
  (answer: RequestListener): RequestListener =>
  (request, response) => {
    const { origin } = request.headers
    if (origin === undefined || origin === ownOrigin(request)) {
      answer(request, response)
    } else {
      response.writeHead(403).end('This origin is not allowed')
    }
  }

export async function startServer(sceneFile: string): Promise<SceneServer> {
  if (!existsSync(sceneFile)) {
    throw new Error(`There is no scene file ${sceneFile}`)
  }
  const page = modulePath(join(MODULES, 'page/index.html'))
  // Throws for a folder that Vite cannot serve
  modulePath(sceneFile)
  const root = dirname(sceneFile)
  const problems: string[] = []
  const vite = await createServer({
    configFile: false,
    envFile: false,
    publicDir: false,
    root,
    // Otherwise a missing file would be answered with a page
    appType: 'custom',
    customLogger: collecting(problems),
    plugins: [findModules(sceneFile), sendFiles(sceneFile)],
    // Prepared packages would reload the page when Vite finds another one
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      // Vite cannot choose a free port, and its usual one may be in use
      middlewareMode: true,
      // A scene that is saved during an export must not change it halfway
      hmr: false,
      ws: false,
      // By default, any page on this computer may read the answers
      cors: false,
      watch: null,
      fs: { allow: [searchForWorkspaceRoot(root), MODULES] },
    },
  })
  try {
    const { origin, close } = await listenLocally(forOwnPage(vite.middlewares))
    return {
      origin,
      pageUrl: `${origin}${page}`,
      problems,
      async close() {
        await close()
        await vite.close()
      },
    }
  } catch (error) {
    await vite.close()
    throw error
  }
}
