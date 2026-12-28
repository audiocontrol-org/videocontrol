/** Loads the module of the scene, but none of the scene's files. */
import { defineScene, type Scene } from '@videocontrol/scene'

export async function loadScene(): Promise<Scene> {
  const { default: scene } = await import('virtual:videocontrol-scene')
  if (!scene) {
    throw new Error(
      'The file of a scene must have the scene as its default export'
    )
  }
  return defineScene(scene)
}
