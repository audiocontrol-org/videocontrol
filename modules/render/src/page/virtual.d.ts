/** The animation's file, which src/server.ts finds. */
declare module 'virtual:videocontrol-animation' {
  import type { Animation } from '@videocontrol/animation'

  const animation: Animation | undefined
  export default animation
}
