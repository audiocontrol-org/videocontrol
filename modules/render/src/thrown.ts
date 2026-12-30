/** An error of the page, on its way to the person who writes the animation. */
import { toError } from '@videocontrol/video-core'

/** An error as the browser gives it. */
export interface Thrown {
  message: string
  stack: string
}

export interface ThrownError extends Thrown {
  /** How many problems Vite had before the page loaded the animation. */
  problemsBefore: number
}

/** An error as a person sees it. */
export interface ErrorInfo {
  /** With what Vite could not load. */
  message: string
  /** Where in the animation's own code the error was, such as "animation.ts:12:5". */
  place?: string
}

/** The parts of an error that can be sent. */
export function thrownParts(thrown: unknown): Thrown {
  const { message, stack = '' } = toError(thrown)
  return { message, stack }
}
