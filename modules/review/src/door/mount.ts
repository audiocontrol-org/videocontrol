import { createRoot, type Root } from 'react-dom/client'

/** Where a page draws, and the element that its file has for it. */
export function mountAt(id: string): { root: Root; element: HTMLElement } {
  const element = document.getElementById(id)
  if (!element) throw new Error(`The page has no place "${id}"`)
  return { root: createRoot(element), element }
}
