import { atLeastZero } from '../../check'

/** How strong each film effect is, with 0 for none of it. */
export interface ProjectorSettings {
  grain: number
  weave: number
  flicker: number
  scratches: number
  lightLeaks: number
  dust: number
  colorFade: number
}

export const DEFAULT_SETTINGS: ProjectorSettings = {
  grain: 0.4,
  weave: 0.4,
  flicker: 0.1,
  scratches: 0.3,
  lightLeaks: 0.3,
  dust: 0.5,
  colorFade: 0.05,
}

export function checkSettings(settings: ProjectorSettings): void {
  atLeastZero(settings.grain, 'grain')
  atLeastZero(settings.weave, 'gate weave')
  atLeastZero(settings.flicker, 'flicker')
  atLeastZero(settings.scratches, 'scratches')
  atLeastZero(settings.lightLeaks, 'light leaks')
  atLeastZero(settings.dust, 'dust')
  atLeastZero(settings.colorFade, 'color fade')
}
