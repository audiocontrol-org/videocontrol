/** What Node asks the page to do. */
import type { Animation } from '@videocontrol/animation'
import type { Thrown } from '@/thrown'

/** What Node knows about an animation: everything but its functions. */
export type AnimationInfo = Omit<Animation, 'create' | 'effects'>

/** A result, or the error, which Playwright would send with its own words. */
export type Outcome<Result> =
  | { ok: true; result: Result }
  | { ok: false; error: Thrown }

export interface ExportPage {
  /** Loads the animation, but none of its files: Node has to allow them first. */
  load(): Promise<Outcome<AnimationInfo>>
  /**
   * Loads the files of the animation and starts it. Returns the name of what draws,
   * such as the graphics chip. With words for all that lays the sheets, pictures
   * are kept for the next time.
   */
  open(maker?: string): Promise<Outcome<string>>
  /** Draws a picture and posts its RGBA bytes to the address. */
  send(frame: number, url: string): Promise<Outcome<void>>
}

declare global {
  interface Window {
    videocontrol: ExportPage
  }
}
