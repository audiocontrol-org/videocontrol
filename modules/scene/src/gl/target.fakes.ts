import type { Target } from './targets'

/** A target with a size, without anything of WebGL behind it. */
export function createFakeTarget(width = 1, height = 1): Target {
  return { texture: {}, framebuffer: {}, width, height }
}
