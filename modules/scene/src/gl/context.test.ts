import { describe, expect, it } from 'vitest'
import { checkContext, type ContextFeatures } from './context'

function context(lost: boolean, ...missing: string[]): ContextFeatures {
  return {
    isContextLost: () => lost,
    getExtension: (name: string) => (missing.includes(name) ? null : {}),
  }
}

describe('checkContext', () => {
  it('accepts a context that has both extensions', () => {
    expect(() => checkContext(context(false))).not.toThrow()
  })

  it.each(['EXT_color_buffer_float', 'OES_texture_float_linear'])(
    'names %s when it is missing',
    (extension) => {
      expect(() => checkContext(context(false, extension))).toThrow(extension)
    }
  )

  it('says that the context is lost, not that an extension is missing', () => {
    const lost = context(true, 'EXT_color_buffer_float')

    expect(() => checkContext(lost)).toThrow('context was lost')
  })
})
