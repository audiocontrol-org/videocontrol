/** What Node asks the page to do. */
import type { Scene } from '@videocontrol/scene'

/** What Node knows about a scene: everything but its functions. */
export type SceneInfo = Omit<Scene, 'create' | 'effects'>

export interface Opened {
  scene: SceneInfo
  /** What draws, such as the name of the graphics chip. */
  renderer: string
}

/** A result, or the message of an error without the traces of the browser. */
export type Outcome<Result> =
  | { ok: true; result: Result }
  | { ok: false; message: string }

export interface ExportPage {
  /** Loads the scene with all its files. */
  open(): Promise<Outcome<Opened>>
  /** Draws a picture and posts its RGBA bytes to the address. */
  send(frame: number, url: string): Promise<Outcome<void>>
}

declare global {
  interface Window {
    videocontrol: ExportPage
  }
}
