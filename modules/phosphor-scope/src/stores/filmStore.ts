import { projector, type ProjectorSettings } from '@videocontrol/animation'
import { createParamStore } from './paramStore'

export const useFilmStore = createParamStore<ProjectorSettings>(
  projector.defaults
)
