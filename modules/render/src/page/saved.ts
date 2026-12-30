/** What a page keeps when it is loaded again, in this tab only. */
import { isObject } from '@videocontrol/animation'

export const SCALES = [0.5, 1] as const
export type Scale = (typeof SCALES)[number]

export interface View {
  /** The time in the animation. */
  seconds: number
  playing: boolean
  /** The size that pictures are drawn at. */
  scale: Scale
  /** Whether each pixel of the picture takes one of the screen. */
  exact: boolean
}

export const FIRST_VIEW: View = {
  seconds: 0,
  playing: false,
  scale: 0.5,
  exact: false,
}

const NAME = 'videocontrol-preview'

export function parseView(text: string | null): View {
  if (text === null) return { ...FIRST_VIEW }
  const saved: unknown = JSON.parse(text)
  if (isObject(saved)) {
    const { seconds, playing, exact } = saved
    const scale = SCALES.find((known) => known === saved.scale)
    if (
      typeof seconds === 'number' &&
      typeof playing === 'boolean' &&
      typeof exact === 'boolean' &&
      scale !== undefined
    ) {
      return { seconds, playing, scale, exact }
    }
  }
  throw new Error(`The saved view is not usable: ${text}`)
}

export const readView = (): View => parseView(sessionStorage.getItem(NAME))

export const saveView = (view: View): void =>
  sessionStorage.setItem(NAME, JSON.stringify(view))
