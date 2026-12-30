import { isAbsolute, relative, resolve, sep } from 'node:path'

/**
 * The path from a folder to something in it, with "/" on every system. Undefined
 * if it lies outside, or is the folder itself.
 */
export function pathInside(folder: string, path: string): string | undefined {
  const inside = relative(folder, resolve(folder, path))
  const isOutside =
    inside === '' || inside.split(sep)[0] === '..' || isAbsolute(inside)
  return isOutside ? undefined : inside.split(sep).join('/')
}
