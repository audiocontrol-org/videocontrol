/** Knows the animation's own modules, and explains errors by their lines. */
import { dirname, resolve, sep } from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'
import { placeOf } from '@/place'
import type { ErrorInfo, ThrownError } from '@/thrown'

export interface Sources {
  /** Takes note of the modules as Vite finds them. */
  readonly plugin: Plugin
  /** The files of these modules, so far. */
  readonly files: ReadonlySet<string>
  /** Adds what Vite could not load, and the place in the animation's own code. */
  explain(error: ThrownError): Promise<ErrorInfo>
  /** Calls back with each place where a module was looked for in vain. */
  onMissing(listener: (place: string) => void): void
}

/** The path of a module without what Vite adds to its address. */
const clean = (id: string): string => id.replace(/[?#].*$/, '')

/** What Chromium says when Vite could not load a module, whatever the reason. */
const NOT_LOADED = 'Failed to fetch dynamically imported module'

/** A message, and what Vite could not load, which the browser does not say. */
function withProblems(message: string, problems: readonly string[]): string {
  // Vite often tells of a problem twice, once with less, and again at each load
  const told = [...new Set(problems)].filter(
    (problem, _i, all) =>
      !all.some((other) => other !== problem && other.includes(problem))
  )
  const known = told.length > 0 && message.startsWith(NOT_LOADED)
  return [...(known ? [] : [message]), ...told].join('\n')
}

export function createSources(
  animationFile: string,
  problems: readonly string[]
): Sources {
  const folder = dirname(animationFile)
  // The animation's own modules: its file, and all that it imports by a path
  const files = new Set([animationFile])
  const listeners: ((place: string) => void)[] = []
  let vite: ViteDevServer | undefined

  return {
    files,
    plugin: {
      name: 'videocontrol:sources',
      enforce: 'pre',

      configureServer(server) {
        vite = server
      },

      async resolveId(id, importer, options) {
        if (!importer || !id.startsWith('.')) return null
        const from = clean(importer)
        if (!files.has(from)) return null
        const found = await this.resolve(id, importer, {
          ...options,
          skipSelf: true,
        })
        const place = resolve(dirname(from), id)
        if (found) files.add(clean(found.id))
        else for (const listener of listeners) listener(place)
        return found
      },
    },

    async explain({ message, stack, problemsBefore }) {
      if (!vite) throw new Error('The server of the animation has not started')
      return {
        message: withProblems(
          message,
          problems.slice(problemsBefore)
        ).replaceAll(folder + sep, ''),
        place: await placeOf(stack, vite, files, folder),
      }
    },

    onMissing: (listener) => void listeners.push(listener),
  }
}
