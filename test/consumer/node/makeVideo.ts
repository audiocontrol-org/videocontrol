/** The types of the render package, for a program that makes its own videos. */
import {
  encode,
  openFrames,
  openPreview,
  sceneFilePath,
  type EncodeOptions,
  type FrameSource,
  type Preview,
  type SceneInfo,
} from '@videocontrol/render'

export async function makeVideo(sceneFile: string): Promise<number> {
  const preview: Preview = await openPreview(sceneFile)
  await preview.close()

  const source: FrameSource = await openFrames(sceneFile)
  const scene: SceneInfo = source.scene
  const options: EncodeOptions = {
    source,
    soundFile: sceneFilePath(source.sceneFile, scene.files.sound),
    output: 'video.mp4',
    first: 0,
    count: scene.frameRate * scene.seconds,
  }
  await encode(options)
  const picture = await source.frame(0)
  await source.close()
  return picture.readUInt8(0)
}
