/** Finds the place in an animation's own code that an error came from. */
import { SourceMap } from 'node:module'
import { relative } from 'node:path'
import type { ViteDevServer } from 'vite'

/** A line of a stack ends with the address of a module, a line and a column. */
const PLACE = /(https?:\/\/\S+?):(\d+):(\d+)\)?$/

interface Place {
  file: string
  line: number
  column: number
}

/** Where a place in a served module is in the file that a person wrote. */
async function placeInFile(
  vite: ViteDevServer,
  frame: string
): Promise<Place | undefined> {
  const [, url, line, column] = PLACE.exec(frame.trim()) ?? []
  if (url === undefined) return undefined
  const path = decodeURI(new URL(url).pathname)
  const module = await vite.moduleGraph.getModuleByUrl(path)
  const map = module?.transformResult?.map
  if (!module?.file || !map || !('version' in map)) return undefined
  const found = new SourceMap({
    file: map.file ?? module.file,
    version: Number(map.version),
    sources: map.sources,
    sourcesContent: map.sourcesContent ?? [],
    names: map.names,
    mappings: map.mappings,
    sourceRoot: '',
  }).findEntry(Number(line) - 1, Number(column) - 1)
  if (!('originalLine' in found)) return undefined
  return {
    file: module.file,
    line: found.originalLine + 1,
    column: found.originalColumn + 1,
  }
}

/**
 * The first place in a stack that is in one of these files, relative to a
 * folder. An error is often thrown by a library, for something in the animation.
 */
export async function placeOf(
  stack: string,
  vite: ViteDevServer,
  files: ReadonlySet<string>,
  folder: string
): Promise<string | undefined> {
  for (const frame of stack.split('\n')) {
    const place = await placeInFile(vite, frame)
    if (place && files.has(place.file)) {
      const { file, line, column } = place
      return `${relative(folder, file)}:${line}:${column}`
    }
  }
  return undefined
}
