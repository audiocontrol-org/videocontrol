/** The types of the render package, for a program that makes its own videos. */
import {
  encode,
  openFrames,
  openPreview,
  animationFilePath,
  type EncodeOptions,
  type FrameSource,
  type Preview,
  type AnimationInfo,
} from '@videocontrol/render'

export async function makeVideo(animationFile: string): Promise<number> {
  const preview: Preview = await openPreview(animationFile)
  await preview.close()

  const source: FrameSource = await openFrames(animationFile)
  const animation: AnimationInfo = source.animation
  const options: EncodeOptions = {
    source,
    soundFile: animationFilePath(source.animationFile, animation.files.sound),
    output: 'video.mp4',
    first: 0,
    count: animation.frameRate * animation.seconds,
  }
  await encode(options)
  const picture = await source.frame(0)
  await source.close()
  return picture.readUInt8(0)
}
