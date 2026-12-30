import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pathInside } from './inside'

const FOLDER = join('/videos', 'boat')

describe('pathInside', () => {
  it('goes from the folder to what is in it', () => {
    expect(pathInside(FOLDER, 'art/../review/a.png')).toBe('review/a.png')
    expect(pathInside(FOLDER, join(FOLDER, '..hidden'))).toBe('..hidden')
  })

  it('knows what lies outside', () => {
    for (const path of ['.', '..', '../boat2/a.png', '/etc/hosts'])
      expect(pathInside(FOLDER, path)).toBeUndefined()
  })
})
