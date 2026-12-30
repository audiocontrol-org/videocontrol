/** The files of an animation, for Node and for the page. */
import { dirname, isAbsolute, resolve } from 'node:path'
import { isObject, type AnimationFiles } from '@videocontrol/animation'

/**
 * Where a file of an animation is. Its path is relative to the folder of the animation's
 * file, so that an animation works wherever its folder is. It may lead out of that
 * folder with "../": an animation is its owner's own code, and its song or the parts
 * that animations share may lie beside it. So an animation can list any file that its
 * owner can read, and code from others is not to be run as an animation.
 */
export function animationFilePath(animationFile: string, path: string): string {
  if (path === '' || isAbsolute(path)) {
    throw new Error(
      `The path "${path}" must be relative to the folder of the animation`
    )
  }
  return resolve(dirname(animationFile), path)
}

/** The paths of all files that an animation lists. */
export const listedPaths = (files: AnimationFiles): string[] => [
  files.sound,
  ...(files.words === undefined ? [] : [files.words]),
  ...Object.values(files.fonts),
  ...Object.values(files.images),
]

const isPaths = (value: unknown): value is Record<string, string> =>
  isObject(value) &&
  Object.values(value).every((path) => typeof path === 'string')

/** Checks the list of files that a page has sent. */
export function parseFiles(value: unknown): AnimationFiles {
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
    'The files of an animation must be a sound, fonts and images, each with a path'
  )
}
