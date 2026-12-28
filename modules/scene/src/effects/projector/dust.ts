import { seededRandom, type Random } from '../../random'
import { dirtColor, picturesOf, type Dirt } from './dirt'
import { STREAM } from './streams'

type DustType = 'speck' | 'hair' | 'blob'

export interface DustParticle extends Dirt {
  type: DustType
  /** In shares of the width and the height. */
  x: number
  y: number
  size: number
  angle: number
  length: number
  curve: number
}

/** In ticks. */
const SHORTEST_LIFE = 60
const LIVES = 200

/** How many places for dust there are at an intensity. */
function places(intensity: number): number {
  return 3 + Math.floor(intensity * 15)
}

function newParticle(random: Random): DustParticle {
  const types: DustType[] = ['speck', 'speck', 'speck', 'hair', 'blob']
  const type = types[Math.floor(random() * types.length)]

  return {
    type,
    x: random(),
    y: random(),
    size: type === 'speck' ? 1 + random() * 2 : 2 + random() * 3,
    angle: random() * Math.PI,
    length: 15 + random() * 30,
    curve: (random() - 0.5) * 0.1,
    opacity: 0.4 + random() * 0.5,
    bright: random() > 0.3,
  }
}

/** The particle that is at one place, and the pictures that it stays for. */
interface Visit {
  index: number
  start: number
  end: number
  /** Gives the life of each particle of the place, in turn. */
  lives: Random
}

/**
 * Returns the particles on a picture. Each place has its own endless row of
 * particles from picture 0, one after another. Only their lives are needed to
 * find the one of a picture: picture 1,000,000 takes about 15,000 steps for each
 * place, once. After that, a place goes on from where it was, and starts again
 * only for an earlier picture. The result does not depend on what was asked
 * before.
 */
export function createDust(seed: number) {
  const visits: Visit[] = []

  const firstVisit = (place: number): Visit => {
    const lives = seededRandom(seed, STREAM.dust, place)
    return { index: 0, start: 0, end: lifeInPictures(lives), lives }
  }
  const lifeInPictures = (lives: Random) =>
    picturesOf(SHORTEST_LIFE + Math.floor(lives() * LIVES))

  const particleAt = (place: number, frame: number): DustParticle => {
    let visit = visits[place]
    if (!visit || frame < visit.start) visit = visits[place] = firstVisit(place)
    while (frame >= visit.end) {
      visit.index++
      visit.start = visit.end
      visit.end += lifeInPictures(visit.lives)
    }
    return newParticle(seededRandom(seed, STREAM.dust, place, visit.index))
  }

  return (frame: number, intensity: number): DustParticle[] =>
    Array.from({ length: places(intensity) }, (_value, place) =>
      particleAt(place, frame)
    )
}

/** Draws dust. Hairs and blobs twitch a little from picture to picture. */
export function drawDust(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  particles: DustParticle[],
  twitch: Random
): void {
  for (const p of particles) {
    const color = dirtColor(p, p.opacity)
    const x = p.x * width
    const y = p.y * height
    ctx.save()

    if (p.type === 'speck') {
      ctx.beginPath()
      ctx.fillStyle = color
      ctx.arc(x, y, p.size, 0, Math.PI * 2)
      ctx.fill()
    } else if (p.type === 'hair') {
      ctx.translate(x, y)
      ctx.rotate(p.angle)
      ctx.beginPath()
      ctx.strokeStyle = color
      ctx.lineWidth = 0.5 + twitch() * 0.5

      // Curved hair path
      ctx.moveTo(0, 0)
      for (let i = 1; i <= 10; i++) {
        const t = i / 10
        const cx = p.length * t
        const cy = Math.sin(t * Math.PI) * p.length * p.curve
        ctx.lineTo(cx, cy)
      }
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.fillStyle = color
      // Irregular blob shape
      ctx.ellipse(x, y, p.size, p.size * 0.6, twitch(), 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.restore()
  }
}
