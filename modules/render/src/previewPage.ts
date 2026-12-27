/** What the server of a preview does more than that of an export. */
import type { RequestListener, ServerResponse } from 'node:http'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { errorMessage } from '@videocontrol/video-core'
import type { Plugin, ViteDevServer } from 'vite'
import { readUpTo } from '@/body'
import { listedPaths, parseFiles, sceneFilePath } from '@/files'
import { ownOrigin } from '@/listen'
import { placeOf } from '@/place'
import {
  CHANGES_ROUTE,
  ERROR_ROUTE,
  FILES_ROUTE,
  type Change,
  type ErrorInfo,
} from '@/previewRoutes'
import type { PageKind, SceneSite } from '@/server'

/** More than any list of files or stack of an error needs. */
const LONGEST_MESSAGE = 1_000_000
/** Files that are saved together are one change, in milliseconds. */
const TOGETHER = 50
/** What an import may leave out at the end of a file's name. */
const ENDINGS = ['', '.ts', '.js', '.json']

/** Answers with what comes back for the text that the server's page posts. */
const answerPost =
  (work: (text: string) => Promise<object>): RequestListener =>
  (request, response) => {
    async function answer(): Promise<void> {
      // A browser always names the origin of such a request
      if (
        request.method !== 'POST' ||
        request.headers.origin !== ownOrigin(request)
      ) {
        response.writeHead(403).end('Only the page of the preview may do this')
        return
      }
      const body = await readUpTo(LONGEST_MESSAGE, request)
      if (!body) throw new Error('The message of the page is too long')
      const result = JSON.stringify(await work(body.toString()))
      response.setHeader('Content-Type', 'application/json')
      response.end(result)
    }
    answer().catch((error: unknown) => {
      response.writeHead(400, { Connection: 'close' }).end(errorMessage(error))
    })
  }

/** The path of a module without what Vite adds to its address. */
const clean = (id: string): string => id.replace(/[?#].*$/, '')

/** Tells all open pages about changes. */
function createAnnouncer(name: string) {
  const pages = new Set<ServerResponse>()
  let count = 0
  let used = false
  let timer: NodeJS.Timeout | undefined

  const send = (page: ServerResponse, change: Change) =>
    page.write(`data: ${JSON.stringify(change)}\n\n`)

  function announce(): void {
    count++
    for (const page of pages) send(page, { name, count, used })
    used = false
  }

  return {
    changed(isUsed: boolean): void {
      used ||= isUsed
      clearTimeout(timer)
      timer = setTimeout(announce, TOGETHER).unref()
    },
    listen(page: ServerResponse): void {
      page.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
      })
      pages.add(page)
      page.on('close', () => pages.delete(page))
      send(page, { name, count, used: false })
    },
  }
}

function createPlugin({
  sceneFile,
  page,
  problems,
  allowFiles,
}: SceneSite): Plugin {
  const folder = dirname(sceneFile)
  // The scene's own modules: its file, and all that it imports by a path
  const sources = new Set([sceneFile])
  const announcer = createAnnouncer(join(basename(folder), basename(sceneFile)))
  let listed = new Set<string>()
  let watch: (paths: string[]) => void = () => undefined

  async function explain(
    stack: string,
    vite: ViteDevServer
  ): Promise<ErrorInfo> {
    const place = await placeOf(stack, vite, sources, folder)
    const short = (problem: string) => problem.replaceAll(folder + sep, '')
    return { problems: problems.map(short), place }
  }

  return {
    name: 'videocontrol:preview',
    enforce: 'pre',

    async resolveId(id, importer, options) {
      if (!importer || !id.startsWith('.')) return null
      const from = clean(importer)
      if (!sources.has(from)) return null
      const found = await this.resolve(id, importer, {
        ...options,
        skipSelf: true,
      })
      const place = resolve(dirname(from), id)
      if (found) sources.add(clean(found.id))
      else watch(ENDINGS.map((ending) => place + ending))
      return found
    },

    configureServer(vite) {
      const { middlewares, moduleGraph, watcher } = vite
      watch = (paths) => void watcher.add(paths)

      watcher.on('all', (_event, file) => {
        // Vite itself keeps the old code of a file that is replaced by another
        moduleGraph.onFileChange(file)
        const modules = moduleGraph.getModulesByFile(file)
        announcer.changed(listed.has(file) || (modules?.size ?? 0) > 0)
      })

      middlewares.use(CHANGES_ROUTE, (_request, response) => {
        // A page asks for this before it loads the scene afresh
        problems.length = 0
        announcer.listen(response)
      })
      middlewares.use(
        FILES_ROUTE,
        answerPost(async (text) => {
          const files = parseFiles(JSON.parse(text))
          listed = new Set(
            listedPaths(files).map((path) => sceneFilePath(sceneFile, path))
          )
          watch([...listed])
          allowFiles(files)
          return {}
        })
      )
      middlewares.use(
        ERROR_ROUTE,
        answerPost((stack) => explain(stack, vite))
      )
      // A short address to open
      middlewares.use((request, response, next) => {
        if (request.url !== '/') return next()
        response.writeHead(302, { Location: page }).end()
      })
    },
  }
}

export const PREVIEW_PAGE: PageKind = {
  html: 'preview.html',
  watch: true,
  createPlugin,
}
