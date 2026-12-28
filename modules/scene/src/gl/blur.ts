/** Gaussian blur of a picture. */
import { atLeastZero } from '../check'
import type { Pass } from './pass'
import { FRAGMENT_HEAD } from './program'
import type { Target, Targets } from './targets'

const BLUR = `${FRAGMENT_HEAD} uniform sampler2D a; uniform vec2 dir; uniform float sigma;
void main(){ vec4 s=vec4(0); float n=0.; int r=int(ceil(sigma*3.));
for(int i=-r;i<=r;i++){ float w=exp(-.5*float(i*i)/(sigma*sigma)); s+=texture(a,uv+dir*float(i))*w; n+=w; } o=s/n; }`
const COPY = `${FRAGMENT_HEAD} uniform sampler2D a; void main(){ o=texture(a,uv); }`

/**
 * Returns a blurred copy of the source, to be released by the caller. Sigma is
 * in pixels of the source. Large blurs are made on a smaller copy, which looks
 * the same, so the result can be smaller than the source. A sigma of 0 gives a
 * plain copy.
 */
export function blurred(
  run: Pass,
  targets: Targets,
  source: Target,
  sigma: number
): Target {
  atLeastZero(sigma, 'blur sigma')
  // No neighbor has any weight below this, and the shader would divide 0 by 0
  // at 0
  if (sigma < 0.1) {
    const copy = targets.take(source.width, source.height)
    run(COPY, copy, { a: source })
    return copy
  }
  const shrink = Math.max(1, 2 ** Math.floor(Math.log2(sigma / 5)))
  const sized = (by: number) =>
    targets.take(Math.ceil(source.width / by), Math.ceil(source.height / by))

  // Halving step by step, so that no pixel of the source is skipped
  let small = source
  for (let by = 2; by <= shrink; by *= 2) {
    const next = sized(by)
    run(COPY, next, { a: small })
    if (small !== source) targets.release(small)
    small = next
  }

  const sideways = sized(shrink)
  const result = sized(shrink)
  const radius = sigma / shrink
  run(BLUR, sideways, {
    a: small,
    dir: [1 / sideways.width, 0],
    sigma: radius,
  })
  run(BLUR, result, { a: sideways, dir: [0, 1 / result.height], sigma: radius })
  targets.release(sideways)
  if (small !== source) targets.release(small)
  return result
}
