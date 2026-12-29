/**
 * The helpers for one WebGL 2 context and one picture size, put together. The
 * context may come from any canvas.
 */
import { blurred } from './blur'
import { checkContext } from './context'
import { createPass, type Pass } from './pass'
import { FRAGMENT_HEAD } from './program'
import { createSurface, type Paint } from './surface'
import { createTargets, type Target } from './targets'

const SHOW = `${FRAGMENT_HEAD} uniform sampler2D a; void main(){ o=vec4(clamp(texture(a,vec2(uv.x,1.-uv.y)).rgb,0.,1.),1.); }`

export interface Workshop {
  readonly run: Pass
  /** A target of the picture's size, or of a whole multiple of it. */
  take(times?: number): Target
  release(...targets: Target[]): void
  /** A blurred copy, to be released. Sigma is in pixels of the picture. */
  blurred(source: Target, sigma: number): Target
  /** A 2D drawing as a target, to be released. */
  painted(paint: Paint): Target
  /** Puts a picture onto the context's canvas, its first row at the top. */
  show(picture: Target): void
}

export function createWorkshop(
  gl: WebGL2RenderingContext,
  { width, height, scale }: { width: number; height: number; scale: number }
): Workshop {
  checkContext(gl)
  const targets = createTargets(gl)
  const run = createPass(gl)
  return {
    run,
    take: (times = 1) => targets.take(width * times, height * times),
    release: targets.release,
    blurred: (source, sigma) => blurred(run, targets, source, sigma),
    painted: createSurface(gl, targets, width, height, scale),
    show: (picture) => run(SHOW, null, { a: picture }),
  }
}
