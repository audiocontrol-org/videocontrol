/** Puts the pictures of a scene together, for the preview and the export. */
import {
  checkPicture,
  createLayer,
  createPaper,
  createPress,
  resizeLayer,
  stepTime,
  type Scene,
} from '@videocontrol/scene'
import { loadFiles } from '@/page/load'
import { createMaterials } from '@/page/materials'

export interface Host {
  readonly scene: Scene
  /** The sound of the scene, which may be longer than the scene. */
  readonly sound: AudioBuffer
  /** Holds the picture that was drawn last. */
  readonly canvas: HTMLCanvasElement
  draw(frame: number): void
}

function scaled(side: number, scale: number, name: string): number {
  const pixels = side * scale
  if (!Number.isInteger(pixels) || pixels <= 0) {
    throw new Error(
      `At a scale of ${scale} the ${name} would be ${pixels} pixels`
    )
  }
  return pixels
}

/**
 * Loads the files of a scene and returns what draws it. This is the only place
 * that finishes a picture, and nothing may be added elsewhere. The scale
 * changes only the size in pixels: the scene cannot see it.
 */
export async function createHost(scene: Scene, scale: number): Promise<Host> {
  const { frameRate, seed } = scene
  const width = scaled(scene.width, scale, 'width')
  const height = scaled(scene.height, scale, 'height')
  const { sound, ...loaded } = await loadFiles(scene)

  const size = { width, height, seed }
  const materials = createMaterials({
    paper: () => createPaper(size),
    press: () => createPress(size),
  })
  const drawScene = scene.create({
    ...loaded,
    width: scene.width,
    height: scene.height,
    frameRate,
    seed,
    paper: materials.paper,
    press: materials.press,
  })
  const effects = scene.effects.map((effect) => effect.create(seed))
  const area = { x: 0, y: 0, width, height }

  // Effects draw from one layer to the other, and the last one ends on this
  const finished = createLayer()
  const other = createLayer()
  resizeLayer(finished, width, height)
  resizeLayer(other, width, height)

  return {
    scene,
    sound,
    canvas: finished.canvas,
    draw(frame) {
      checkPicture(scene, frame)
      const moment = { frame, time: stepTime(frame, frameRate) }
      const picture = materials.picture(() => drawScene(moment.time))

      let [from, to] =
        effects.length % 2 === 0 ? [finished, other] : [other, finished]
      from.ctx.drawImage(picture, 0, 0)
      for (const apply of effects) {
        apply(to.ctx, from.canvas, area, moment)
        ;[from, to] = [to, from]
      }
    },
  }
}
