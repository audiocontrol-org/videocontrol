/** Shows a scene with its sound in the user's own browser. */
import { resolve } from 'node:path'
import { PREVIEW_PAGE } from '@/previewPage'
import { startServer } from '@/server'

export interface Preview {
  /** The address to open. It works until the preview is closed. */
  readonly url: string
  close(): Promise<void>
}

/** Serves the preview of a scene. It follows the files of the scene. */
export async function openPreview(sceneFile: string): Promise<Preview> {
  const { origin, close } = await startServer(resolve(sceneFile), PREVIEW_PAGE)
  return { url: `${origin}/`, close }
}
