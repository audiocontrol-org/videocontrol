import { describe, expect, it } from 'vitest'
import { sceneFilePath } from '@/files'
import { fileUrl, pathInUrl } from '@/fileUrl'

describe('sceneFilePath', () => {
  it('starts at the folder of the scene', () => {
    const scene = '/songs/my song/scene.ts'
    expect(sceneFilePath(scene, 'sound.wav')).toBe('/songs/my song/sound.wav')
    expect(sceneFilePath(scene, '../fonts/a.ttf')).toBe('/songs/fonts/a.ttf')
  })

  it('refuses an empty and an absolute path', () => {
    for (const path of ['', '/etc/hosts']) {
      expect(() => sceneFilePath('/a/scene.ts', path)).toThrow(
        `The path "${path}" must be relative`
      )
    }
  })
})

describe('fileUrl', () => {
  it.each(['../a b/50% #1?&=+.wav', 'müsik/ü.wav'])('keeps "%s"', (path) => {
    // A browser changes some addresses, as URL does here
    const { href } = new URL(fileUrl(path), 'http://127.0.0.1:1')
    expect(pathInUrl(href)).toBe(path)
  })

  it('refuses an address without a path', () => {
    expect(() => pathInUrl('/scene-file')).toThrow('No file is named')
  })
})
