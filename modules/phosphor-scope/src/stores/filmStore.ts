import { projector, type ProjectorSettings } from '@videocontrol/scene'
import { createParamStore } from './paramStore'

export const useFilmStore = createParamStore<ProjectorSettings>(
  projector.defaults
)
