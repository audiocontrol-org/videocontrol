/** How the page asks the server for a file of the animation. Both use this. */
export const FILE_ROUTE = '/animation-file'

const PATH = 'path'

// In the query, because a browser would shorten "../" in the path of a URL
export const fileUrl = (path: string): string =>
  `${FILE_ROUTE}?${new URLSearchParams({ [PATH]: path })}`

export function pathInUrl(url: string): string {
  const path = new URL(url, 'http://localhost').searchParams.get(PATH)
  if (path === null) throw new Error(`No file is named in ${url}`)
  return path
}

/**
 * Where Vite serves a file by its place on the computer. Vite itself takes "#"
 * and "?" for the end of a path, so that it cannot serve such a folder.
 */
export function modulePath(file: string): string {
  if (/[#?]/.test(file)) {
    throw new Error(
      `The path "${file}" must not contain "#" or "?". Rename the folder`
    )
  }
  return `/@fs${encodeURI(file)}`
}
