/**
 * Opens the animation that is named and closes it again: a preview if that is asked
 * for, and else the pictures of an export, of which it draws one.
 */
import { errorMessage } from '@videocontrol/video-core'
import { openFrames, openPreview } from '@/index'

const [, , animationFile, kind] = process.argv

try {
  if (kind === 'preview') {
    const { url, close } = await openPreview(animationFile)
    await fetch(url)
    await close()
  } else {
    const source = await openFrames(animationFile)
    await source.frame(0)
    await source.close()
  }
  console.log('opened and closed')
} catch (error) {
  console.log(`failed: ${errorMessage(error)}`)
}
