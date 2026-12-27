import { fileURLToPath } from 'node:url'

/** The file of the example scene, for the scripts here. */
export const EXAMPLE_SCENE = fileURLToPath(
  new URL('../../../examples/crossing/scene.ts', import.meta.url)
)
