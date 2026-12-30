/** Loads the files of an animation. An error names the file as the animation does. */
import {
  createLoudness,
  parseWordList,
  type Animation,
  type Stage,
  type Word,
} from '@videocontrol/animation'
import { errorMessage } from '@videocontrol/video-core'
import { fileUrl } from '@/fileUrl'

/** The rate that sounds are decoded to. */
const SAMPLE_RATE = 48_000

/** Does something with a file, and adds its path to an error. */
async function using<Result>(
  path: string,
  use: (response: Response) => Promise<Result>
): Promise<Result> {
  const response = await fetch(fileUrl(path))
  if (!response.ok) throw new Error(await response.text())
  try {
    return await use(response)
  } catch (error) {
    throw new Error(`The file "${path}" is not usable: ${errorMessage(error)}`)
  }
}

/** The canvas replaces a font that it cannot use, without any error. */
async function loadFont(family: string, path: string): Promise<void> {
  if (family.trim() === '' || /["'\\]/.test(family)) {
    throw new Error(
      `The font of "${path}" needs a name without quote marks, not "${family}"`
    )
  }
  await using(path, async (response) => {
    const face = new FontFace(family, await response.arrayBuffer())
    await face.load()
    document.fonts.add(face)
    const found = await document.fonts.load(`16px "${family}"`)
    if (!found.includes(face)) {
      throw new Error(`the page does not find its font by the name "${family}"`)
    }
  })
}

const loadImage = (path: string): Promise<ImageBitmap> =>
  using(path, async (response) => createImageBitmap(await response.blob()))

const loadWords = (path: string): Promise<Word[]> =>
  using(path, async (response) => parseWordList(await response.json()))

function loadSound(path: string, seconds: number): Promise<AudioBuffer> {
  return using(path, async (response) => {
    const decoder = new OfflineAudioContext(1, 1, SAMPLE_RATE)
    const sound = await decoder.decodeAudioData(await response.arrayBuffer())
    if (sound.duration < seconds - 1 / SAMPLE_RATE) {
      throw new Error(
        `it lasts ${sound.duration.toFixed(3)} s, and the animation ${seconds} s`
      )
    }
    return sound
  })
}

function loudnessOf(sound: AudioBuffer): Stage['loudness'] {
  const channels = Array.from({ length: sound.numberOfChannels }, (_value, i) =>
    sound.getChannelData(i)
  )
  return createLoudness(channels, sound.sampleRate)
}

export interface LoadedFiles extends Pick<
  Stage,
  'words' | 'images' | 'loudness'
> {
  sound: AudioBuffer
}

export async function loadFiles({
  files,
  seconds,
}: Pick<Animation, 'files' | 'seconds'>): Promise<LoadedFiles> {
  const [sound, words, images] = await Promise.all([
    loadSound(files.sound, seconds),
    files.words === undefined ? [] : loadWords(files.words),
    Promise.all(
      Object.entries(files.images).map(
        async ([name, path]) => [name, await loadImage(path)] as const
      )
    ),
    ...Object.entries(files.fonts).map(([family, path]) =>
      loadFont(family, path)
    ),
  ])
  return {
    sound,
    loudness: loudnessOf(sound),
    words,
    images: Object.fromEntries(images),
  }
}
