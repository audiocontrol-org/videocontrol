/** Serves the page, the scene and the scene's files with Vite. */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { errorMessage } from '@videocontrol/video-core'
import {
  createLogger,
  createServer,
  searchForWorkspaceRoot,
  type Logger,
  type Plugin,
} from 'vite'
import { sceneFilePath } from '@/files'
import { FILE_ROUTE, pathInUrl } from '@/fileUrl'
import { LOCAL, originOf } from '@/listen'

/** This package's modules: its sources, or what was built from them. */
const MODULES = dirname(fileURLToPath(import.meta.url))
const SCENE_ID = 'virtual:videocontrol-scene'

export interface SceneServer {
  /** Such as http://127.0.0.1:5000. */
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
      if (id.startsWith('@/') && importer?.startsWith(MODULES)) {
        return this.resolve(join(MODULES, id.slice(2)), importer)
      }
      return null
    },
  }
}

async function sendFile(
  sceneFile: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const path = pathInUrl(request.url ?? '')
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
function sendFiles(sceneFile: string): Plugin {
  return {
    name: 'videocontrol:files',
    configureServer: (server) => () => {
      // Here Vite has already refused requests of other hosts
      server.middlewares.use(FILE_ROUTE, (request, response) => {
        void sendFile(sceneFile, request, response)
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

export async function startServer(sceneFile: string): Promise<SceneServer> {
  if (!existsSync(sceneFile)) {
    throw new Error(`There is no scene file ${sceneFile}`)
  }
  const root = dirname(sceneFile)
  const problems: string[] = []
  const server = await createServer({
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
      host: LOCAL,
      port: 0,
      // A scene that is saved during an export must not change it halfway
      hmr: false,
      ws: false,
      watch: null,
      fs: { allow: [searchForWorkspaceRoot(root), MODULES] },
    },
  })
  try {
    await server.listen()
    if (!server.httpServer) throw new Error('Vite started without a server')
    const origin = originOf(server.httpServer)
    const page = encodeURI(join(MODULES, 'page/index.html'))
    return {
      origin,
      pageUrl: `${origin}/@fs${page}`,
      problems,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}
