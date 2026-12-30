/** Loads the module of the animation, but none of the animation's files. */
import { defineAnimation, type Animation } from '@videocontrol/animation'

export async function loadAnimation(): Promise<Animation> {
  const { default: animation } = await import('virtual:videocontrol-animation')
  if (!animation) {
    throw new Error(
      'The file of an animation must have the animation as its default export'
    )
  }
  return defineAnimation(animation)
}
