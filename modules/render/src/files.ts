/** The files of a scene, for Node and for the page. */
import { dirname, isAbsolute, resolve } from 'node:path'

/**
 * Where a file of a scene is. Its path is relative to the folder of the scene's
 * file, so that a scene works wherever its folder is.
 */
export function sceneFilePath(sceneFile: string, path: string): string {
  if (path === '' || isAbsolute(path)) {
    throw new Error(
      `The path "${path}" must be relative to the folder of the scene`
    )
  }
  return resolve(dirname(sceneFile), path)
}
