import { errorMessage } from '@videocontrol/video-core'
import frameUrl from './frame.webp'

let frameImage: HTMLImageElement | null = null

/** Loads the photo of the oscilloscope. Nothing can be drawn before that. */
export async function loadFrameImage(): Promise<void> {
  const image = new Image()
  image.src = frameUrl
  try {
    await image.decode()
  } catch (error) {
    throw new Error(
      `Could not load the picture of the oscilloscope. Reload the page to try again. (${errorMessage(error)})`
    )
  }
  frameImage = image
}

export function getFrameImage(): HTMLImageElement {
  if (!frameImage) {
    throw new Error('The picture of the oscilloscope has not been loaded')
  }
  return frameImage
}
