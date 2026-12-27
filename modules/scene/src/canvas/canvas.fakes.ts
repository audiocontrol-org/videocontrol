import { createHash } from 'node:crypto'
import { afterEach, beforeEach, vi } from 'vitest'

/** A 2D context that accepts every call and draws nothing. */
export function createFakeContext(drawImage = vi.fn()) {
  const pixels = (width: number, height: number) => ({
    data: new Uint8ClampedArray(width * height * 4),
  })
  const gradient = () => ({ addColorStop: () => {} })
  const known: Record<string, unknown> = {
    canvas: { width: 160, height: 90 },
    drawImage,
    createImageData: pixels,
    getImageData: (_x: number, _y: number, width: number, height: number) =>
      pixels(width, height),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
  }
  return new Proxy(known, {
    get: (target, name) => target[String(name)] ?? (() => {}),
  })
}

/** The context of a new canvas, which a test has replaced by a fake. */
export function createTarget(size?: Size): CanvasRenderingContext2D {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) throw new Error('The test needs a context for the target')
  if (size) {
    ctx.canvas.width = size.width
    ctx.canvas.height = size.height
  }
  return ctx
}

type Size = { width: number; height: number }

/** A small picture, unless another size is asked for. */
export const SMALL: Size = { width: 320, height: 180 }

export function createPicture({ width, height }: Size = SMALL) {
  const picture = document.createElement('canvas')
  picture.width = width
  picture.height = height
  return picture
}

/**
 * Gives each test of the file its own recording page as the document. renew()
 * starts over within a test, with canvases numbered from 0 again.
 */
export function useRecordingPage() {
  let page = createRecordingDocument()
  const renew = () => {
    page = createRecordingDocument()
    vi.stubGlobal('document', page.document)
  }
  beforeEach(renew)
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  return { renew, calls: () => page.calls(), clear: () => page.clear() }
}

/** A page's canvases, which note down everything that is drawn on them. */
export interface RecordingDocument {
  document: { createElement(): object }
  /** What was drawn since the last clear(), one line for each call. */
  calls(): string[]
  clear(): void
}

export function createRecordingDocument(): RecordingDocument {
  let calls: string[] = []
  const numbers = new Map<unknown, number>()
  const written = (value: unknown): unknown => {
    if (numbers.has(value)) return `canvas ${numbers.get(value)}`
    // The pixels of noise are too long to write out
    if (value instanceof Uint8ClampedArray) {
      return createHash('sha1').update(value).digest('hex')
    }
    return value
  }
  const note = (who: number, name: string, values: unknown[]) =>
    calls.push(
      `${who} ${name} ${JSON.stringify(values, (_key, value) => written(value))}`
    )

  const createElement = () => {
    const number = numbers.size
    const canvas = { width: 0, height: 0, getContext: () => context }
    numbers.set(canvas, number)
    const fake = createFakeContext()
    const context: object = new Proxy(fake, {
      get: (target, name) => {
        if (name === 'canvas') return canvas
        const known: unknown = Reflect.get(target, name)
        return (...values: unknown[]) => {
          note(number, String(name), values)
          const result: unknown =
            typeof known === 'function' ? known(...values) : undefined
          if (!String(name).endsWith('Gradient')) return result
          return {
            addColorStop: (...stop: unknown[]) => note(number, 'stop', stop),
          }
        }
      },
      set: (_target, name, value) => {
        note(number, `set ${String(name)}`, [value])
        return true
      },
    })
    return canvas
  }

  return {
    document: { createElement },
    calls: () => calls,
    clear: () => {
      calls = []
    },
  }
}
