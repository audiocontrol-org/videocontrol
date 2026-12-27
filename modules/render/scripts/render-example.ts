/** Renders the example scene to examples/crossing/crossing.mp4. */
import { fileURLToPath } from 'node:url'
import { pictureCount } from '@videocontrol/scene'
import { encode, openFrames, sceneFilePath } from '@/index'

const sceneFile = fileURLToPath(
  new URL('../../../examples/crossing/scene.ts', import.meta.url)
)
const output = sceneFilePath(sceneFile, 'crossing.mp4')

const source = await openFrames(sceneFile)
try {
  const { scene, renderer } = source
  const count = pictureCount(scene)
  console.log(`Drawing ${count} pictures with ${renderer}`)
  const soundFile = sceneFilePath(sceneFile, scene.files.sound)
  await encode({ source, soundFile, first: 0, count, output })
  console.log(`Wrote ${output}`)
} finally {
  await source.close()
}
