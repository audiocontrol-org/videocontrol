/** What "videocontrol render" writes beside a video, for all who read it. */

export interface Rendered {
  /** SHA-256 of the video that this belongs to. */
  video: string
  /**
   * The commit of the sources when rendering began, and whether some of them
   * were not committed. Null where there is no commit.
   */
  sources: { commit: string; changed: boolean } | null
  /** SHA-256 of the lockfile and of each file that the animation lists, by path. */
  files: Record<string, string>
  /** The pictures that were drawn, by their number in the animation. */
  pictures: { first: number; count: number; frameRate: number }
}

/** Where it is, such as "video.mp4.json". */
export const renderedPath = (video: string): string => `${video}.json`
