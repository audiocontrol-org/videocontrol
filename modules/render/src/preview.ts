/** Shows an animation with its sound in the user's own browser. */
import { resolve } from 'node:path'
import { PREVIEW_PAGE } from '@/previewPage'
import { startServer } from '@/server'

export interface Preview {
  /** The address to open. It works until the preview is closed. */
  readonly url: string
  close(): Promise<void>
}

/** Serves the preview of an animation. It follows the files of the animation. */
export async function openPreview(animationFile: string): Promise<Preview> {
  const { origin, close } = await startServer(
    resolve(animationFile),
    PREVIEW_PAGE
  )
  return { url: `${origin}/`, close }
}
