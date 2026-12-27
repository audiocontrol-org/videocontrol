import { createParamStore } from './paramStore'

export interface FilmParams {
  grain: number
  weave: number
  flicker: number
  scratches: number
  lightLeaks: number
  dust: number
  colorFade: number
}

export const useFilmStore = createParamStore<FilmParams>({
  // Default values from original
  grain: 0.4,
  weave: 0.4,
  flicker: 0.15,
  scratches: 0.3,
  lightLeaks: 0.3,
  dust: 0.5,
  colorFade: 0.15,
})
