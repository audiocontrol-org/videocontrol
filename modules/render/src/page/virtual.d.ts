/** The scene's file, which src/server.ts finds. */
declare module 'virtual:videocontrol-scene' {
  import type { Scene } from '@videocontrol/scene'

  const scene: Scene | undefined
  export default scene
}
