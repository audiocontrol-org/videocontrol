/** Opens the scene that is named, draws one picture and closes it. */
import { errorMessage } from '@videocontrol/video-core'
import { openFrames } from '@/browser'

try {
  const source = await openFrames(process.argv[2])
  await source.frame(0)
  await source.close()
  console.log('drawn and closed')
} catch (error) {
  console.log(`failed: ${errorMessage(error)}`)
}
