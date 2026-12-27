/** What Node asks the page to do. */
import type { Scene } from '@videocontrol/scene'

/** What Node knows about a scene: everything but its functions. */
export type SceneInfo = Omit<Scene, 'create' | 'effects'>

/** A result, or the message of an error without the traces of the browser. */
export type Outcome<Result> =
  | { ok: true; result: Result }
  | { ok: false; message: string }

export interface ExportPage {
  /** Loads the scene, but none of its files: Node has to allow them first. */
  load(): Promise<Outcome<SceneInfo>>
  /**
   * Loads the files of the scene and starts it. Returns the name of what draws,
   * such as the graphics chip.
   */
  open(): Promise<Outcome<string>>
  /** Draws a picture and posts its RGBA bytes to the address. */
  send(frame: number, url: string): Promise<Outcome<void>>
}

declare global {
  interface Window {
    videocontrol: ExportPage
  }
}
