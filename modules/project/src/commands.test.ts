import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runIn } from './commands.fakes'
import { readRecord } from './entries'
import { lock, paper, toDirection, toDiscovery } from './entries.fakes'
import { renderTo } from './versions.fakes'

const REST = `---
name: oars-rest
title: The oars rest at the end
kind: creative
stages: [kickoff, making]
---

## Intent

Nobody has to row any more.
`

let folder: string
/** What Git follows, as far as a test says. */
let tracked: string[]
const at = (name: string) => join(folder, name)
const text = (name: string) => readFileSync(at(name), 'utf8')
const write = (name: string, content: string) =>
  writeFileSync(at(name), content)

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'project-'))
  tracked = []
})
afterEach(() => rmSync(folder, { recursive: true }))

const command = (...args: string[]) => runIn(folder, args, tracked)

async function succeed(...args: string[]): Promise<string> {
  const { status, all } = await command(...args)
  expect({ status, all }).toEqual({ status: 0, all })
  return all
}
async function fail(...args: string[]): Promise<string> {
  const { status, all } = await command(...args)
  expect({ status, all }).toEqual({ status: 1, all })
  return all
}

const SAID = { heard: 'chat', words: 'Yes, please.', why: null }
function entryFile(parts: object): string {
  write('entry.json', JSON.stringify({ ...SAID, ...parts }))
  return at('entry.json')
}
const record = (parts: object, where = '.') =>
  succeed('record', entryFile(parts), '--in', at(where))
const refuse = (parts: object, where = '.') =>
  fail('record', entryFile(parts), '--in', at(where))

const RECORD = 'agreements/decisions.json'
const entriesIn = (where = '.') =>
  readRecord(text(join(where, RECORD)), RECORD).entries
const change = (after: string | null, where = 'video', name = 'oars-rest') => ({
  ...{ type: 'change', agreement: name, in: where, after },
})

async function render(content: string): Promise<string> {
  const video = at('video.mp4')
  await renderTo(video, content)
  return video
}

async function keep(content: string): Promise<string> {
  const said = await succeed('keep', await render(content), '--in', folder)
  const [name] = /[0-9a-f]{12}/.exec(said) ?? []
  if (name === undefined) throw new Error(`No version in "${said}"`)
  return name
}

describe('init', () => {
  it('starts a video with what we recommend for the process', async () => {
    await succeed('init', '--open', 'no')
    expect(readdirSync(at('agreements'))).toHaveLength(14)
    expect(await succeed('status')).toContain('kickoff')
    expect(await succeed('check')).toContain('Nothing is wrong')
  })

  it('makes only a record for a video that belongs to a project', async () => {
    await succeed('init', '--many', '--open', 'no')
    await succeed('init', at('boat'))
    expect(readdirSync(at('boat/agreements'))).toEqual(['decisions.json'])
    expect(await succeed('status', at('boat'))).toContain('yes-is-said')
  })

  it('takes the folder with --in, too, as the other commands do', async () => {
    await succeed('init', at('boat'), '--open', 'no')
    for (const name of ['status', 'check', 'compare']) {
      expect(await succeed(name, '--in', at('boat')), name).toBe(
        await succeed(name, at('boat'))
      )
      expect(await fail(name, at('boat'), '--in', at('boat'))).toContain(
        'only once'
      )
    }
  })

  it('starts nothing where something is already, and says what is there', async () => {
    await succeed('init', '--open', 'no')
    const before = text(RECORD)
    expect(await fail('init', '--open', 'yes')).toMatch(/a video.*kickoff/i)
    expect(text(RECORD)).toBe(before)
  })

  it('takes over whether strangers can see it, and refuses to differ', async () => {
    await succeed('init', '--many', '--open', 'yes')
    expect(await fail('init', at('boat'), '--open', 'no')).toContain('yes')
    expect(await fail('init', at('boat'), '--many')).toContain('belongs to')
    await succeed('init', at('boat'))
    expect(text('boat/.gitignore')).toContain('/agreements/')
  })

  it('does not take a video that lies above for a project', async () => {
    await succeed('init', '--open', 'no')
    expect(await fail('init', at('boat'))).toMatch(/strangers/)
    await succeed('init', at('boat'), '--open', 'no')
    expect(readdirSync(at('boat/agreements'))).toHaveLength(14)
  })

  it('replaces nothing that somebody has written', async () => {
    mkdirSync(at('agreements'))
    write('agreements/yes-is-said.md', 'mine')
    expect(await fail('init', '--open', 'no')).toContain('yes-is-said.md')
    expect(text('agreements/yes-is-said.md')).toBe('mine')
    expect(readdirSync(at('agreements'))).toEqual(['yes-is-said.md'])
  })

  it('asks at the start whether strangers can see the repository', async () => {
    expect(await fail('init')).toMatch(/strangers.*--open yes.*--open no/s)
    expect(existsSync(at('agreements'))).toBe(false)
    expect(await fail('init', '--open', 'maybe')).toContain('maybe')
  })

  it('leaves private folders out of Git if they can, and says that they need a backup', async () => {
    write('.gitignore', 'node_modules\n*.mp4')
    expect(await succeed('init', '--open', 'yes')).toMatch(/backup/)
    const lines = text('.gitignore').split('\n')
    for (const line of ['node_modules', '/agreements/', '/review/', '*.mp4'])
      expect(lines.filter((one) => one === line)).toEqual([line])
  })

  it('leaves out the file that entries are written in, which has private words', async () => {
    await succeed('init', '--open', 'yes')
    expect(text('.gitignore').split('\n')).toContain('/entry.json')
  })

  it('keeps them in Git if not, and leaves out only the videos', async () => {
    expect(await succeed('init', '--open', 'no')).not.toMatch(/backup/)
    const lines = text('.gitignore').split('\n')
    expect(lines).toContain('/versions/')
    expect(lines).not.toContain('/agreements/')
  })
})

describe('record', () => {
  beforeEach(async () => void (await succeed('init', '--open', 'no')))

  it('adds an entry with its number and the time', async () => {
    await record(toDiscovery)
    expect(entriesIn()).toEqual([
      { ...SAID, ...toDiscovery, id: 1, at: '2027-01-02T10:00:00.000Z' },
    ])
  })

  it('writes nothing when an entry is refused', async () => {
    const before = text(RECORD)
    expect(await refuse(toDirection)).toContain('Next is "discovery"')
    await refuse({ ...toDiscovery, mood: 'calm' })
    await refuse(change('no header'))
    expect(text(RECORD)).toBe(before)
    expect(readdirSync(at('agreements'))).toHaveLength(14)
  })

  it('says what was agreed when it refuses', async () => {
    await record(toDiscovery)
    const element = { element: 'mast', recommends: 'One fold', asks: 'One?' }
    const refused = await refuse({ type: 'proposal', ...element })
    expect(refused).toContain('not locked yet')
    expect(refused).toContain('change-fits-stage')
  })

  it('writes the policy and the entry together, with the text before and after', async () => {
    await record(change(REST))
    expect(text('agreements/oars-rest.md')).toBe(REST)
    const drifting = REST.replace('row any more', 'steer any more')
    await record(change(drifting))
    await record(change(null))
    expect(existsSync(at('agreements/oars-rest.md'))).toBe(false)
    expect(entriesIn()).toMatchObject([
      { before: null, after: REST },
      { before: REST, after: drifting },
      { before: drifting, after: null },
    ])
    expect(await succeed('check')).toContain('Nothing is wrong')
  })

  it.each(['creative/oars', 'Yes-Is-Said', '../../escaped', '__proto__'])(
    'refuses "%s" as a name before it writes anything',
    async (name) => {
      const before = text(RECORD)
      const last = name.split('/').at(-1) ?? name
      const named = REST.replace('name: oars-rest', `name: ${last}`)
      expect(await refuse(change(named, 'video', name))).toContain(
        'small letters'
      )
      expect(text(RECORD)).toBe(before)
      expect(await succeed('check')).toContain('Nothing is wrong')
    }
  )

  it('lets one entry through with an exception, and not a second one with an older exception', async () => {
    const name = 'propose-elements'
    await record(toDiscovery)
    await record(toDirection)
    const version = await keep('The boat')
    await record(paper)
    await record({ ...lock, version })
    const exception = {
      ...{ type: 'exception', agreement: name, case: 'Once' },
      lets: { type: 'decision' },
    }
    const decide = (element: string) => ({
      ...{ type: 'decision', element, proposal: null },
      ...{ decided: 'Red', turnedDown: [] },
    })
    await record(exception)
    const other = text(`agreements/${name}.md`).replace('## Int', '\n## Int')
    const changed = other.replace('In practice\n\n', 'In practice\n\nAlways. ')
    await record(change(changed, 'video', name))
    expect(await succeed('status')).not.toContain('still stand')
    expect(await refuse(decide('flag'))).toContain(name)
    await record(exception)
    expect(await succeed('status')).toContain('still stand')
    await record(decide('flag'))
    expect(await refuse(decide('mast'))).toContain(name)
  })

  it('refuses an answer to a version that does not exist', async () => {
    await record(toDiscovery)
    const to = { version: 'aaaaaaaaaaaa' }
    const response = { type: 'response', by: 'Sam', to, answer: 'Good' }
    expect(await refuse(response)).toContain('aaaaaaaaaaaa')
  })

  it('refuses a change that changes nothing', async () => {
    await record(change(REST))
    expect(await refuse(change(REST))).toContain('nothing')
    expect(await refuse(change(null, 'video', 'no-such'))).toContain('no-such')
  })

  it('says that an exception is about something that nobody agreed on', async () => {
    const exception = { type: 'exception', agreement: 'no-such', case: 'Once' }
    expect(await refuse(exception)).toContain('no-such')
  })

  it('refuses a lock or an approval of a version that does not exist', async () => {
    await record(toDiscovery)
    await record(toDirection)
    await record(paper)
    expect(await refuse(lock)).toContain('aaaaaaaaaaaa')
    const version = await keep('The boat')
    await record({ ...lock, version })
    const none = { type: 'approve', version: 'bbbbbbbbbbbb' }
    expect(await refuse(none)).toContain('bbbbbbbbbbbb')
    write(`versions/${version}.mp4`, 'changed')
    expect(await refuse({ type: 'approve', version })).toContain('changed')
  })

  it('takes the words of a question into the answer', async () => {
    const asking = REST.replace(
      'stages:',
      'questions:\n  - id: when\n    ask: When do they rest?\nstages:'
    )
    await record(change(asking))
    const answer = { type: 'answer', agreement: 'oars-rest', answer: 'Late.' }
    expect(await succeed('status')).toContain('When do they rest?')
    expect(await refuse({ ...answer, question: 'why' })).toContain('when')
    await record({ ...answer, question: 'when' })
    expect(entriesIn()[1]).toMatchObject({ asked: 'When do they rest?' })
  })
})

describe('two sessions', () => {
  beforeEach(async () => void (await succeed('init', '--open', 'no')))

  it('refuses to write while another session writes', async () => {
    write('agreements/.writing', String(process.ppid))
    expect(await refuse(toDiscovery)).toMatch(/another/i)
    expect(existsSync(at('agreements/.writing'))).toBe(true)
    expect(entriesIn()).toEqual([])
  })

  it('goes on after a process that broke off has left its file', async () => {
    // No process has such a high number
    write('agreements/.writing', '99999999')
    expect(await record(toDiscovery)).toMatch(/broke off/)
    expect(entriesIn()).toHaveLength(1)
    expect(existsSync(at('agreements/.writing'))).toBe(false)
  })

  it('finishes a change that broke off after the record was written', async () => {
    const before = text('agreements/yes-is-said.md')
    const after = before.replace('Silence is not a yes', 'Silence is no yes')
    await record(change(after, 'video', 'yes-is-said'))
    // As if the second file had not been written
    write('agreements/yes-is-said.md', before)

    expect(await succeed('status')).toContain('Silence is no yes')
    expect(await fail('check')).toMatch(/yes-is-said.*did not reach/)
    expect(await record(toDiscovery)).toContain('yes-is-said')
    expect(text('agreements/yes-is-said.md')).toBe(after)
    expect(await succeed('check')).toContain('Nothing is wrong')
  })
})

describe('files that were changed by hand', () => {
  const FILE = 'agreements/yes-is-said.md'
  let edited: string
  beforeEach(async () => {
    await succeed('init', '--open', 'no')
    edited = text(FILE).replace('Silence is not a yes', 'Silence is no yes')
  })

  it('asks for the entry, and takes it', async () => {
    const before = text(FILE)
    write(FILE, edited)
    expect(await fail('check')).toMatch(/yes-is-said.*changed.*entry/)
    await record(change(edited, 'video', 'yes-is-said'))
    expect(entriesIn()[0]).toMatchObject({ before, after: edited })
    expect(await succeed('check')).toContain('Nothing is wrong')
  })

  it('does not replace them with something else', async () => {
    write(FILE, edited)
    const other = edited.replace('no yes', 'never a yes')
    expect(await refuse(change(other, 'video', 'yes-is-said'))).toContain(
      'by hand'
    )
    expect(text(FILE)).toBe(edited)
  })

  it('asks for the entry when a file is new or gone', async () => {
    write('agreements/oars-rest.md', REST)
    rmSync(at(FILE))
    const problems = await fail('check')
    expect(problems).toMatch(/oars-rest.*new/)
    expect(problems).toMatch(/yes-is-said.*gone/)
  })

  it('leaves a file alone that somebody has put back, and asks for the entry', async () => {
    const before = text(FILE)
    await record(change(null, 'video', 'yes-is-said'))
    await record(toDiscovery)
    write(FILE, before)
    expect(await fail('check')).toMatch(/yes-is-said.*new.*entry/)
    await record(toDirection)
    expect(text(FILE)).toBe(before)
  })

  it('does not mind a formatter', async () => {
    write(FILE, text(FILE).replaceAll('\n- ', '\n* '))
    expect(await succeed('check')).toContain('Nothing is wrong')
  })
})

describe('several videos of one project', () => {
  beforeEach(async () => {
    await succeed('init', '--many', '--open', 'no')
    await succeed('init', at('boat'))
    await succeed('init', at('kite'))
  })

  it('changes for all in the record of the project', async () => {
    await record(change(REST, 'project'), 'boat')
    expect(entriesIn()).toHaveLength(1)
    expect(entriesIn('boat')).toEqual([])
    expect(await succeed('status', at('kite'))).toContain('oars-rest')
  })

  it('leaves out for one what still holds for the other', async () => {
    await record(change(null, 'video', 'yes-is-said'), 'boat')
    expect(await succeed('status', at('boat'))).not.toContain('yes-is-said:')
    expect(await succeed('status', at('kite'))).toContain('yes-is-said')
    expect(existsSync(at('agreements/yes-is-said.md'))).toBe(true)
  })

  it('refuses in the project what belongs to one video', async () => {
    expect(await refuse(toDiscovery)).toContain('one video')
    expect(await fail('keep', await render('The boat'))).toContain('video')
  })
})

describe('check', () => {
  it('finds private files that Git already follows in an open repository', async () => {
    tracked = ['review/shots.json']
    await succeed('init', '--open', 'yes')
    expect(await fail('check')).toContain('review/shots.json')
  })

  it('does not mind them in a closed one', async () => {
    tracked = ['review/shots.json']
    await succeed('init', '--open', 'no')
    expect(await succeed('check')).toContain('Nothing is wrong')
  })

  it('finds that the video of a lock is gone', async () => {
    await succeed('init', '--open', 'no')
    await record(toDiscovery)
    await record(toDirection)
    const version = await keep('The boat')
    await record(paper)
    await record({ ...lock, version })
    rmSync(at(`versions/${version}.mp4`))
    expect(await fail('check')).toContain(version)
    expect(await succeed('status')).toMatch(/gone/)
  })

  it('finds that the video of an earlier approval is gone', async () => {
    await succeed('init', '--open', 'no')
    await record(toDiscovery)
    await record(toDirection)
    const first = await keep('The boat')
    await record(paper)
    await record({ ...lock, version: first })
    const second = await keep('The boat, later')
    await record({ type: 'approve', version: second })
    await record({ type: 'stage', stage: 'making' })
    await record({ type: 'approve', version: first })
    rmSync(at(`versions/${second}.mp4`))
    expect(await fail('check')).toContain(second)
    expect(await succeed('status')).toMatch(new RegExp(`gone[^]*${second}`))
  })

  it('finds exceptions to what nobody agreed on', async () => {
    await succeed('init', '--open', 'no')
    const exception = { agreement: 'yes-is-said', case: 'Once' }
    await record({ type: 'exception', ...exception })
    write(RECORD, text(RECORD).replace('"agreement": "yes', '"agreement": "no'))
    expect(await fail('check')).toMatch(/entry 1.*no-is-said/)
  })

  it('looks at the project above a video, too', async () => {
    await succeed('init', '--many', '--open', 'no')
    await succeed('init', at('boat'))
    write('agreements/oars-rest.md', REST)
    expect(await fail('check', at('boat'))).toMatch(/oars-rest.*new/)
  })

  it('names a record that is broken', async () => {
    await succeed('init', '--open', 'no')
    write(RECORD, text(RECORD).replace('"kind"', '"sort"'))
    expect(await fail('check')).toContain('decisions.json')
  })

  it('says what to do where nothing was started', async () => {
    expect(await fail('check')).toContain('videocontrol-project init')
  })
})

describe('compare', () => {
  it('says when there is nothing newer', async () => {
    await succeed('init', '--open', 'no')
    expect(await succeed('compare')).toMatch(/nothing/i)
  })

  it('does not offer what was left out on purpose', async () => {
    await succeed('init', '--open', 'no')
    await record(change(null, 'video', 'work-goes-on'))
    expect(await succeed('compare')).toMatch(/nothing/i)
  })
})

it('never prints the word policy, in any command or in the help', async () => {
  const texts = [
    (await command('--help')).all,
    (await command('record')).all,
    (await command('init')).all,
    await succeed('init', '--open', 'yes'),
    await succeed('status'),
    await succeed('compare'),
    await refuse({ type: 'answer', agreement: 'yes-is-said' }),
    await refuse({
      type: 'proposal',
      element: 'a',
      recommends: 'b',
      asks: 'c',
    }),
    await refuse(change('---\nname: a\n---\n')),
  ]
  rmSync(at('agreements/yes-is-said.md'))
  texts.push(await fail('check'))
  expect(texts.join('\n')).not.toMatch(/polic/i)
})
