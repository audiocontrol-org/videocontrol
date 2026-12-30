import { setTimeout as wait } from 'node:timers/promises'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { openFrames } from '@/browser'
import { runAlone } from '@/e2e/helpers/alone'
import {
  browsersRunning,
  freezeBrowsers,
  killBrowsers,
  serversRunning,
} from '@/e2e/helpers/processes'
import {
  createAnimationFolder,
  slowed,
  type AnimationFolder,
} from '@/e2e/helpers/animations'

describe('what never ends', () => {
  let folder: AnimationFolder
  beforeAll(() => {
    folder = createAnimationFolder()
  })
  afterAll(async () => {
    // Only a test that has failed leaves one, and a frozen one never ends
    if ((await browsersRunning()) > 0) await killBrowsers()
    folder.remove()
  })

  /** Far more than the steps before the one that hangs need. */
  const limit = 5000

  it.each([
    [
      'code',
      '(await new Promise(() => {}), {})',
      'The code of the animation was not loaded after 5 s',
    ],
    [
      'create',
      '{ create() { while (true); } }',
      'The animation had not loaded its files and finished create() after 5 s',
    ],
  ])(
    'is named while an animation opens: %s',
    async (name, changes, message) => {
      const before = serversRunning()
      const file = folder.change(name, changes)
      await expect(openFrames(file, { limit })).rejects.toThrow(message)
      expect(await browsersRunning()).toBe(0)
      expect(serversRunning()).toBe(before)
    }
  )

  it('is named with the number and the time of its picture', async () => {
    const before = serversRunning()
    const file = folder.change('picture', slowed('time > 0 ? 1e9 : 0'))
    const source = await openFrames(file, { limit })
    await source.frame(0)
    await expect(source.frame(100)).rejects.toThrow(
      'Picture 100 (4.17 s): Not finished after 5 s'
    )
    expect(await browsersRunning()).toBe(0)
    expect(serversRunning()).toBe(before)
  })
  it('is named also when the browser itself stands still, and all is closed', async () => {
    const before = serversRunning()
    const file = folder.change('animation', '{}')
    const source = await openFrames(file, { limit })
    await source.frame(0)
    await freezeBrowsers()
    // Playwright waits for 30 s before it kills such a browser
    await expect(source.frame(1)).rejects.toThrow(
      'Picture 1 (0.05 s): Not finished after 5 s'
    )
    expect(await browsersRunning()).toBe(0)
    expect(serversRunning()).toBe(before)
  })
})

describe('a limit', () => {
  it('does not count the time for which the computer sleeps', async () => {
    const working = runAlone('workWithin.ts', ['4000'])
    const { child } = working
    let out = ''
    child.stdout?.on('data', (data) => (out += String(data)))
    await vi.waitUntil(() => out.includes('begun'), { timeout: 20_000 })
    child.kill('SIGSTOP')
    await wait(5000)
    child.kill('SIGCONT')
    expect((await working).stdout).toBe('begun\nfinished\n')
  })
})
