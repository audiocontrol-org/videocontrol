/** What the server of a preview does more than that of an export. */
import type { RequestListener, ServerResponse } from 'node:http'
import { basename, dirname, join } from 'node:path'
import { isObject } from '@videocontrol/animation'
import { errorMessage } from '@videocontrol/video-core'
import type { Plugin } from 'vite'
import { readUpTo } from '@/body'
import { listedPaths, parseFiles, animationFilePath } from '@/files'
import { ownOrigin } from '@videocontrol/command'
import {
  CHANGES_ROUTE,
  ERROR_ROUTE,
  FILES_ROUTE,
  type Change,
} from '@/previewRoutes'
import type { PageKind, AnimationSite } from '@/server'
import type { ThrownError } from '@/thrown'

/** More than any list of files or stack of an error needs. */
const LONGEST_MESSAGE = 1_000_000
/** Files that are saved together are one change, in milliseconds. */
const TOGETHER = 50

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

function parseThrown(text: string): ThrownError {
  const thrown: unknown = JSON.parse(text)
  if (
    isObject(thrown) &&
    typeof thrown.message === 'string' &&
    typeof thrown.stack === 'string' &&
    typeof thrown.problemsBefore === 'number'
  ) {
    const { message, stack, problemsBefore } = thrown
    return { message, stack, problemsBefore }
  }
  throw new Error('An error of the page needs a message, a stack and a number')
}

/** Tells all open pages about changes. */
function createAnnouncer(name: string, problems: readonly string[]) {
  const pages = new Set<ServerResponse>()
  let count = 0
  let used = false
  let timer: NodeJS.Timeout | undefined

  function send(page: ServerResponse, used: boolean): void {
    const change: Change = { name, count, problems: problems.length, used }
    page.write(`data: ${JSON.stringify(change)}\n\n`)
  }

  function announce(): void {
    count++
    for (const page of pages) send(page, used)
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
      send(page, false)
    },
  }
}

function createPlugin({
  animationFile,
  page,
  problems,
  allowFiles,
  explain,
  onMissing,
}: AnimationSite): Plugin {
  const folder = dirname(animationFile)
  const announcer = createAnnouncer(
    join(basename(folder), basename(animationFile)),
    problems
  )
  let listed = new Set<string>()

  return {
    name: 'videocontrol:preview',

    configureServer(vite) {
      const { middlewares, moduleGraph, watcher } = vite
      // What an import may leave out. The path itself can be that of a folder,
      // which is then watched with all that comes into it
      const endings = ['', ...vite.config.resolve.extensions]
      onMissing((place) => watcher.add(endings.map((ending) => place + ending)))

      watcher.on('all', (_event, file) => {
        // Vite itself keeps the old code of a file that is replaced by another
        moduleGraph.onFileChange(file)
        const modules = moduleGraph.getModulesByFile(file)
        announcer.changed(listed.has(file) || (modules?.size ?? 0) > 0)
      })

      middlewares.use(CHANGES_ROUTE, (_request, response) =>
        announcer.listen(response)
      )
      middlewares.use(
        FILES_ROUTE,
        answerPost(async (text) => {
          const files = parseFiles(JSON.parse(text))
          listed = new Set(
            listedPaths(files).map((path) =>
              animationFilePath(animationFile, path)
            )
          )
          watcher.add([...listed])
          allowFiles(files)
          return {}
        })
      )
      middlewares.use(
        ERROR_ROUTE,
        answerPost((text) => explain(parseThrown(text)))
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
