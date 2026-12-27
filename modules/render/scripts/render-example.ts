/** Renders the example scene to examples/crossing/crossing.mp4. */
import { pictureCount } from '@videocontrol/scene'
import { encode, openFrames, sceneFilePath } from '@/index'
import { EXAMPLE_SCENE } from './example'

const output = sceneFilePath(EXAMPLE_SCENE, 'crossing.mp4')

const source = await openFrames(EXAMPLE_SCENE)
try {
  const { scene, renderer } = source
  const count = pictureCount(scene)
  console.log(`Drawing ${count} pictures with ${renderer}`)
  const soundFile = sceneFilePath(EXAMPLE_SCENE, scene.files.sound)
  await encode({ source, soundFile, first: 0, count, output })
  console.log(`Wrote ${output}`)
} finally {
  await source.close()
}
