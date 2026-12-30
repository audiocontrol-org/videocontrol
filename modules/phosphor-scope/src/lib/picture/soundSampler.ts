import type { AudioAnalysisData } from '@videocontrol/video-core'
import { TICKS_PER_SECOND } from '@videocontrol/animation'

/** The sound at one moment, of which the screen shows one trace. */
export interface Sound {
  /** Null while nothing plays. */
  analysisData: AudioAnalysisData | null
  /** The time since the sample before it. */
  ticks: number
}

/**
 * Leaves out animation frames of fast displays. The brightness of the screen
 * depends on the number of traces, so it must be about 60 per second on all.
 */
const MIN_INTERVAL_MS = 12

/** Collects the sound at several moments within each picture. */
export function createSoundSampler(readSound: () => AudioAnalysisData | null): {
  sample(timestamp: number): void
  take(): Sound[]
} {
  let sounds: Sound[] = []
  let sampledAt: number | null = null

  return {
    sample(timestamp) {
      const elapsed = sampledAt === null ? 0 : timestamp - sampledAt
      if (sampledAt !== null && elapsed < MIN_INTERVAL_MS) return
      sampledAt = timestamp

      const data = readSound()
      sounds.push({
        // The engine uses its arrays again for the next sample
        analysisData: data && {
          timeDomainLeft: data.timeDomainLeft.slice(),
          timeDomainRight: data.timeDomainRight.slice(),
          frequencyData: data.frequencyData.slice(),
        },
        ticks: (elapsed * TICKS_PER_SECOND) / 1000,
      })
    },
    take() {
      const taken = sounds
      sounds = []
      return taken
    },
  }
}
