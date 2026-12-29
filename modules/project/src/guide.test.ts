import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { COMMAND_NAMES } from '@/args'
import { run } from '@/commands'
import { ENTRY_TYPES } from '@/entries'
import { readStandard } from '@/standard'

const from = (path: string) =>
  fileURLToPath(new URL(`../${path}`, import.meta.url))
const guide = readFileSync(from('guide.md'), 'utf8')
const skill = readFileSync(from('skill/SKILL.md'), 'utf8')

async function command(here: string, ...args: string[]) {
  const texts = { out: '', err: '' }
  const status = await run(args, {
    here,
    out: { write: (text: string) => (texts.out += text) },
    err: { write: (text: string) => (texts.err += text) },
    now: () => new Date(),
    trackedIn: async () => [],
  })
  return { status, ...texts }
}

describe('the guide', () => {
  it.each(COMMAND_NAMES.filter((name) => name !== 'guide'))(
    'names the command %s',
    (name) => expect(guide).toContain(`videocontrol-project ${name}`)
  )

  it('has a row for each kind of entry, and for no other', () => {
    const table = guide.slice(guide.indexOf('## Writing it down'))
    const rows = [...table.matchAll(/^\| `([a-z-]+)` /gm)]
      .map(([, type]) => type)
      .filter((type) => type !== 'type')
    expect(rows.sort()).toEqual([...ENTRY_TYPES].sort())
  })

  it('asks for the design tools', () => {
    for (const text of [guide, skill]) {
      expect(text).toContain('`/design`')
      expect(text).toContain('`frontend-design`')
    }
  })

  it('never says policy, and stays short', () => {
    expect(guide + skill).not.toMatch(/polic/i)
    expect(guide.split('\n').length).toBeLessThan(200)
  })

  it('is printed with the creative ones that can be offered', async () => {
    const { status, out } = await command(from('.'), 'guide')
    expect(status).toBe(0)
    expect(out).toContain(guide.trim())
    for (const { text } of (await readStandard()).creative)
      expect(out).toContain(text.trim())
  })

  it('has a skill that leads to it', () => {
    expect(skill).toContain('videocontrol-project guide')
    expect(skill).toContain('videocontrol-project status')
  })
})

describe('the made-up project for the trial', () => {
  let folder: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'boat-'))
    cpSync(from('trial/boat'), folder, { recursive: true })
  })
  afterEach(() => rmSync(folder, { recursive: true }))

  it('is in order, once its video is there', async () => {
    const [{ name }] = JSON.parse(
      readFileSync(join(folder, 'versions.json'), 'utf8')
    )
    mkdirSync(join(folder, 'versions'))
    // Not a real video: this repository holds none
    writeFileSync(join(folder, `versions/${name}.mp4`), 'A paper boat')
    expect(await command(folder, 'check')).toEqual({
      status: 0,
      out: 'Nothing is wrong\n',
      err: '',
    })
    const { out } = await command(folder, 'status')
    expect(out).toContain('Stage: making')
    expect(out).toContain('choruses-build')
    expect(out).not.toContain('Questions without an answer')
  })
})
