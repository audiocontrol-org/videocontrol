/** Plays a decoded sound, and knows which moment of it is heard. */
import { wait } from '@/page/wait'

/** The parts of an AudioContext that tell the time. */
export interface OutputClock {
  /** What the page has prepared up to, which is heard only later. */
  readonly currentTime: number
  readonly outputLatency: number
  getOutputTimestamp(): AudioTimestamp
}

/**
 * The time in the context that leaves the speakers now. The browser reports it
 * now and then, together with the time of the report in milliseconds.
 */
export function heardAt(clock: OutputClock, now: number): number {
  const { contextTime = 0, performanceTime = 0 } = clock.getOutputTimestamp()
  const heard =
    performanceTime > 0
      ? contextTime + (now - performanceTime) / 1000
      : clock.currentTime - clock.outputLatency
  return Math.min(clock.currentTime, heard)
}

export interface Player {
  /**
   * Plays from a time on, and stops what played. Resolves to false if the
   * browser allows no sound before the user has clicked in the page.
   */
  play(from: number): Promise<boolean>
  stop(): void
  /** The time in the sound that is heard now. */
  heard(): number
  /** Whether a sound that should play has not moved for a while. */
  isStuck(): boolean
}

/** Enough to start at an exact time, in seconds. */
const LEAD = 0.03
/** How long a browser may take to start its sound, in milliseconds. */
const PATIENCE = 1500
/** A sound that stands still for so many milliseconds is stuck. */
const STUCK_AFTER = 2000

interface Playing {
  from: number
  /** When it starts in the context's time. Unknown until the context runs. */
  startsAt?: number
  source: AudioBufferSourceNode
}

/** The sound ends with the animation, also when its file is longer. */
export function createPlayer(sound: AudioBuffer, seconds: number): Player {
  // Only while it plays: a context that waits can lose its device in a sleep
  let context: AudioContext | undefined
  let playing: Playing | undefined
  let moved = { to: 0, at: 0 }

  function stop(): void {
    playing = undefined
    void context?.close()
    context = undefined
  }

  return {
    stop,

    async play(from) {
      // One that waits for the context was not started, and cannot be stopped
      if (playing?.startsAt !== undefined) playing.source.stop()
      context ??= new AudioContext({ sampleRate: sound.sampleRate })
      const running = context
      const source = running.createBufferSource()
      source.buffer = sound
      source.connect(running.destination)
      const mine: Playing = { from, source }
      playing = mine

      if (running.state !== 'running') {
        // Without a click, this may wait for ever. Closing it is no error
        const resumed = running.resume().catch(() => undefined)
        await Promise.race([resumed, wait(PATIENCE)])
      }
      if (playing !== mine) return false
      if (running.state !== 'running') {
        stop()
        return false
      }
      mine.startsAt = running.currentTime + LEAD
      source.start(mine.startsAt, from, seconds - from)
      moved = { to: running.currentTime, at: performance.now() }
      return true
    },

    heard() {
      if (!playing || !context) throw new Error('No sound is playing')
      const { from, startsAt } = playing
      if (startsAt === undefined) return from
      return from + Math.max(0, heardAt(context, performance.now()) - startsAt)
    },

    isStuck() {
      if (!context || playing?.startsAt === undefined) return false
      const now = performance.now()
      if (context.currentTime !== moved.to) {
        moved = { to: context.currentTime, at: now }
      }
      return now - moved.at > STUCK_AFTER
    },
  }
}
