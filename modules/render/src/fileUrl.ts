/** How the page asks the server for a file of the scene. Both use this. */
export const FILE_ROUTE = '/scene-file'

const PATH = 'path'

// In the query, because a browser would shorten "../" in the path of a URL
export const fileUrl = (path: string): string =>
  `${FILE_ROUTE}?${new URLSearchParams({ [PATH]: path })}`

export function pathInUrl(url: string): string {
  const path = new URL(url, 'http://localhost').searchParams.get(PATH)
  if (path === null) throw new Error(`No file is named in ${url}`)
  return path
}
