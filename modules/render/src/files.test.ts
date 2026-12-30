import { describe, expect, it } from 'vitest'
import { parseFiles, animationFilePath } from '@/files'
import { fileUrl, modulePath, pathInUrl } from '@/fileUrl'

describe('animationFilePath', () => {
  it('starts at the folder of the animation', () => {
    const animation = '/songs/my song/animation.ts'
    expect(animationFilePath(animation, 'sound.wav')).toBe(
      '/songs/my song/sound.wav'
    )
    expect(animationFilePath(animation, '../fonts/a.ttf')).toBe(
      '/songs/fonts/a.ttf'
    )
  })

  it('refuses an empty and an absolute path', () => {
    for (const path of ['', '/etc/hosts']) {
      expect(() => animationFilePath('/a/animation.ts', path)).toThrow(
        `The path "${path}" must be relative`
      )
    }
  })
})

describe('parseFiles', () => {
  const FILES = { sound: 'a.wav', fonts: { Jost: 'b.woff2' }, images: {} }

  it('returns a good list, with or without words', () => {
    expect(parseFiles(FILES)).toEqual(FILES)
    const words = { ...FILES, words: 'c.json' }
    expect(parseFiles(words)).toEqual(words)
  })

  it.each([
    null,
    [],
    { ...FILES, sound: undefined },
    { ...FILES, words: 1 },
    { ...FILES, fonts: { Jost: 1 } },
    { ...FILES, images: ['a.png'] },
  ])('refuses %j', (value) => {
    expect(() => parseFiles(value)).toThrow('The files of an animation must be')
  })
})

describe('fileUrl', () => {
  it.each(['../a b/50% #1?&=+.wav', 'müsik/ü.wav'])('keeps "%s"', (path) => {
    // A browser changes some addresses, as URL does here
    const { href } = new URL(fileUrl(path), 'http://127.0.0.1:1')
    expect(pathInUrl(href)).toBe(path)
  })

  it('refuses an address without a path', () => {
    expect(() => pathInUrl('/animation-file')).toThrow('No file is named')
  })
})

describe('modulePath', () => {
  it('gives an address for a path with a space or a percent sign', () => {
    expect(modulePath('/a b/50%/ü.ts')).toBe('/@fs/a%20b/50%25/%C3%BC.ts')
  })

  it('refuses a path that Vite cannot serve', () => {
    for (const path of ['/a #1/b.ts', '/why?/b.ts']) {
      expect(() => modulePath(path)).toThrow(`"${path}" must not contain`)
    }
  })
})
