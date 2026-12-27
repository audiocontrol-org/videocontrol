/** The files of a scene, for Node and for the page. */
import { dirname, isAbsolute, resolve } from 'node:path'
import { isObject, type SceneFiles } from '@videocontrol/scene'

/**
 * Where a file of a scene is. Its path is relative to the folder of the scene's
 * file, so that a scene works wherever its folder is. It may lead out of that
 * folder with "../": a scene is its owner's own code, and its song or the parts
 * that scenes share may lie beside it. So a scene can list any file that its
 * owner can read, and code from others is not to be run as a scene.
 */
export function sceneFilePath(sceneFile: string, path: string): string {
  if (path === '' || isAbsolute(path)) {
    throw new Error(
      `The path "${path}" must be relative to the folder of the scene`
    )
  }
  return resolve(dirname(sceneFile), path)
}

/** The paths of all files that a scene lists. */
export const listedPaths = (files: SceneFiles): string[] => [
  files.sound,
  ...(files.words === undefined ? [] : [files.words]),
  ...Object.values(files.fonts),
  ...Object.values(files.images),
]

const isPaths = (value: unknown): value is Record<string, string> =>
  isObject(value) &&
  Object.values(value).every((path) => typeof path === 'string')

/** Checks the list of files that a page has sent. */
export function parseFiles(value: unknown): SceneFiles {
  if (isObject(value)) {
    const { sound, words, fonts, images } = value
    if (
      typeof sound === 'string' &&
      (words === undefined || typeof words === 'string') &&
      isPaths(fonts) &&
      isPaths(images)
    ) {
      return { sound, words, fonts, images }
    }
  }
  throw new Error(
    'The files of a scene must be a sound, fonts and images, each with a path'
  )
}
