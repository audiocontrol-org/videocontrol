/** Where the preview is in the animation. While it plays, the sound decides. */
import {
  lastPicture,
  nearestPicture,
  stepTime,
  type Animation,
} from '@videocontrol/animation'
import { frameDueAt } from '@/clock'
import type { Player } from '@/page/player'

/**
 * How a wish to play ended. "refused" is the browser's, and "replaced" means
 * that something newer was asked for meanwhile.
 */
export type Start = 'started' | 'refused' | 'replaced' | 'paused'

export interface Transport {
  isPlaying(): boolean
  /** The time that is heard, or that it would play from. */
  seconds(): number
  /** The picture that is due, now or so many seconds later in the sound. */
  picture(later?: number): number
  /** Plays on, or from the beginning after the last picture. */
  play(): Promise<Start>
  pause(): void
  /** Goes to a picture. The sound goes on from there if it plays. */
  showPicture(frame: number): Promise<Start>
  /** Pauses, and goes so many pictures on or back. */
  step(by: number): void
  /** Pauses at the end or when the sound is stuck. Call it while it plays. */
  check(): 'playing' | 'paused' | 'ended' | 'stuck'
}

export function createTransport(
  animation: Pick<Animation, 'frameRate' | 'seconds'>,
  player: Player
): Transport {
  const last = lastPicture(animation)
  let at = 0
  let playing = false
  let starts = 0

  const seconds = () => (playing ? player.heard() : at)
  const picture = (later = 0) =>
    frameDueAt(seconds() + (playing ? later : 0), animation)

  async function playFrom(from: number): Promise<Start> {
    const mine = ++starts
    at = from
    playing = true
    const started = await player.play(from)
    if (mine !== starts) return 'replaced'
    playing = started
    return started ? 'started' : 'refused'
  }

  function pause(): void {
    at = seconds()
    starts++
    playing = false
    player.stop()
  }

  async function showPicture(frame: number): Promise<Start> {
    const time = stepTime(nearestPicture(animation, frame), animation.frameRate)
    if (playing) return playFrom(time)
    at = time
    return 'paused'
  }

  return {
    isPlaying: () => playing,
    seconds,
    picture,
    play: () => playFrom(picture() === last ? 0 : seconds()),
    pause,
    showPicture,
    step(by) {
      pause()
      void showPicture(picture() + by)
    },
    check() {
      if (!playing) return 'paused'
      const stuck = player.isStuck()
      const ended = player.heard() >= animation.seconds
      if (stuck || ended) pause()
      return ended ? 'ended' : stuck ? 'stuck' : 'playing'
    },
  }
}
