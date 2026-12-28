import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { openFrames } from '@/browser'
import {
  browsersRunning,
  freezeBrowsers,
  killBrowsers,
  serversRunning,
} from '@/e2e/helpers/processes'
import {
  createSceneFolder,
  slowed,
  type SceneFolder,
} from '@/e2e/helpers/scenes'

describe('what never ends', () => {
  let folder: SceneFolder
  beforeAll(() => {
    folder = createSceneFolder()
  })
  afterAll(async () => {
    folder.remove()
    // Only a test that has failed leaves one, and a frozen one never ends
    if ((await browsersRunning()) > 0) await killBrowsers()
  })

  /** Far more than the steps before the one that hangs need. */
  const limit = 5000

  it.each([
    [
      'code',
      '(await new Promise(() => {}), {})',
      'The code of the scene was not loaded after 5 s',
    ],
    [
      'create',
      '{ create() { while (true); } }',
      'The scene had not loaded its files and finished create() after 5 s',
    ],
  ])('is named while a scene opens: %s', async (name, changes, message) => {
    const before = serversRunning()
    const file = folder.change(name, changes)
    await expect(openFrames(file, { limit })).rejects.toThrow(message)
    expect(await browsersRunning()).toBe(0)
    expect(serversRunning()).toBe(before)
  })

  it('is named with the number and the time of its picture', async () => {
    const before = serversRunning()
    const file = folder.change('picture', slowed('time > 0 ? 1e9 : 0'))
    const source = await openFrames(file, { limit })
    await source.frame(0)
    await expect(source.frame(100)).rejects.toThrow(
      'Picture 100 (4.17 s) was not finished after 5 s'
    )
    expect(await browsersRunning()).toBe(0)
    expect(serversRunning()).toBe(before)
  })
  it('is named also when the browser itself stands still, and all is closed', async () => {
    const before = serversRunning()
    const file = folder.change('scene', '{}')
    const source = await openFrames(file, { limit })
    await source.frame(0)
    await freezeBrowsers()
    // Playwright waits for 30 s before it kills such a browser
    await expect(source.frame(1)).rejects.toThrow(
      'Picture 1 (0.05 s) was not finished after 5 s'
    )
    expect(await browsersRunning()).toBe(0)
    expect(serversRunning()).toBe(before)
  })
})

describe('a limit', () => {
  it('does not count the time for which the computer sleeps', async () => {
    const child = spawn(
      process.execPath,
      ['--import', 'tsx', 'e2e/helpers/workWithin.ts', '4000'],
      { cwd: fileURLToPath(new URL('..', import.meta.url)) }
    )
    let out = ''
    child.stdout.on('data', (data) => (out += String(data)))
    const closed = once(child, 'close')
    await vi.waitUntil(() => out.includes('begun'), { timeout: 20_000 })
    child.kill('SIGSTOP')
    await wait(5000)
    child.kill('SIGCONT')
    await closed
    expect(out).toBe('begun\nfinished\n')
  })
})
