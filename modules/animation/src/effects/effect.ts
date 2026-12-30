/**
 * What a visual effect is: it takes the finished picture and draws it changed.
 */
import { atLeastZero, finite, wholeNumber } from '../check'

/** An area of a picture, in its pixels. */
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** What an effect may know about the moment. The same moment always gives the same result. */
export interface Moment {
  frame: number
  time: number
}

/**
 * Draws the whole finished picture, with the effect, onto the target, which it
 * fills. The area is the part of the picture that is not black.
 */
export type ApplyEffect<Settings> = (
  target: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  area: Rect,
  moment: Moment,
  settings: Settings
) => void

export interface Effect<Settings> {
  readonly name: string
  readonly defaults: Settings
  create(seed: number): ApplyEffect<Settings>
}

export type ApplyChosen = (
  target: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  area: Rect,
  moment: Moment
) => void

/** An effect with its settings, ready to be listed in an animation. */
export interface ChosenEffect {
  readonly name: string
  create(seed: number): ApplyChosen
}

export function choose<Settings extends object>(
  effect: Effect<Settings>,
  settings?: Partial<NoInfer<Settings>>
): ChosenEffect {
  const chosen: Settings = { ...effect.defaults, ...settings }
  return {
    name: effect.name,
    create(seed) {
      const apply = effect.create(seed)
      return (target, picture, area, moment) =>
        apply(target, picture, area, moment, chosen)
    },
  }
}

export function checkMoment({ frame, time }: Moment): void {
  wholeNumber(frame, 'frame number')
  atLeastZero(frame, 'frame number')
  finite(time, 'time')
}

/**
 * Fills the target with black and then draws on it in the pixels of the
 * picture, whatever the size of the target.
 */
export function ontoTarget(
  target: CanvasRenderingContext2D,
  { width, height }: { width: number; height: number },
  draw: () => void
): void {
  target.save()
  target.scale(target.canvas.width / width, target.canvas.height / height)
  target.fillStyle = '#000000'
  target.fillRect(0, 0, width, height)
  draw()
  target.restore()
}
