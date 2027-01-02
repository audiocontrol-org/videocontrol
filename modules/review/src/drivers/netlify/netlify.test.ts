import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, expect, it } from 'vitest'
import { netlifyDriver } from '@/drivers/netlify/netlify'
import { randomKey } from '@/store'

const folder = mkdtempSync(join(tmpdir(), 'netlify-'))
afterAll(() => rmSync(folder, { recursive: true }))
const file = (name: string, text: string) => {
  const path = join(folder, name)
  writeFileSync(path, text)
  return path
}
const KEY = randomKey()
const program = {
  gate: file('gate.js', 'export default 1\n'),
  door: new Map([['index.html', file('door.html', 'the door')]]),
  pages: new Map([['index.html', file('page.html', 'the review page')]]),
}
const settings = { driver: 'netlify', site: 'a-site', ways: ['google'] }

let site: Record<string, unknown>
let deploys: Record<string, unknown>[]
/** Everything that was deployed, by its path. */
let deployed: Record<string, string>
let commands: string[][]
/** What changes when something is deployed. */
let onDeploy: (gate: string) => void
let answers: (request: Request) => Response
beforeEach(() => {
  site = {
    ...{ id: 'id-1', name: 'a-site', ssl_url: 'https://a-site.netlify.app' },
    ...{ admin_url: 'https://app.netlify.com/projects/a-site' },
    ...{ published_deploy: null, identity_instance_id: 'x' },
  }
  deploys = []
  deployed = {}
  commands = []
  onDeploy = (gate) => {
    answers = () => new Response('[]', { headers: { 'X-Review-Gate': gate } })
  }
  answers = () => new Response('Not found', { status: 404 })
})

const driver = (from = program) =>
  netlifyDriver({
    program: from,
    async run(args, cwd) {
      commands.push(args)
      if (args[1] === 'getSite') return JSON.stringify(site)
      if (args[1] === 'listSiteDeploys') return JSON.stringify(deploys)
      if (args[0] !== 'deploy') throw new Error(`Unknown: ${args.join(' ')}`)
      for (const name of readdirSync(cwd, {
        recursive: true,
        encoding: 'utf8',
      }))
        if (/\.\w+$/.test(name))
          deployed[name] = readFileSync(join(cwd, name), 'utf8')
      const gate = args[args.indexOf('--message') + 1]
      onDeploy(gate)
      return '{}'
    },
    ask: async (request) => answers(request),
    wait: async () => undefined,
  })
const connect = (changed = {}, from = program, files?: string) =>
  driver(from).connect({ ...settings, ...changed }, async () => KEY, files)

it('deploys the gate, and nothing that is private', async () => {
  const place = await connect()
  await place.install()
  expect(Object.keys(deployed).sort()).toEqual([
    'netlify.toml',
    'netlify/edge-functions/review.js',
    'site/robots.txt',
  ])
  const all = Object.values(deployed).join('\n')
  expect(all).not.toContain(KEY)
  expect(all).not.toContain('the review page')
  expect(commands.flat().join(' ')).not.toContain(KEY)
  const gate = deployed['netlify/edge-functions/review.js']
  expect(gate).toContain(btoa('the door'))
  expect(gate).toContain(place.gate)
  expect(gate).toContain('export default 1')
  expect(commands.at(-1)).toEqual(
    expect.arrayContaining(['--prod', '--no-build', '--site', 'id-1'])
  )
})

it('has another gate as soon as anything of it changes', async () => {
  const { gate } = await connect()
  expect((await connect()).gate).toBe(gate)
  const door = new Map([['index.html', file('new.html', 'a new door')]])
  const pages = new Map([['index.html', file('new.html', 'a new door')]])
  const others = [
    await connect({ ways: ['github'] }),
    await connect({}, { ...program, door }),
    await connect({}, { ...program, pages }),
    await connect(
      {},
      { ...program, gate: file('gate2.js', 'export default 2') }
    ),
    await driver().connect(settings, async () => randomKey()),
  ]
  const gates = others.map((one) => one.gate)
  expect(new Set([gate, ...gates]).size).toBe(6)
})

it('waits until the old gate is gone everywhere', async () => {
  const place = await connect()
  let asked = 0
  onDeploy = (gate) => {
    const old = [2, 5]
    answers = () => {
      asked += 1
      if (asked === 3) return new Response('', { status: 502 })
      const id = old.includes(asked) ? 'old' : gate
      return new Response('[]', { headers: { 'X-Review-Gate': id } })
    }
  }
  await place.install()
  expect(asked).toBe(15)
})

it('says when the new gate does not answer', async () => {
  const place = await connect()
  onDeploy = () => undefined
  await expect(place.install()).rejects.toThrow('does not answer')
})

it('knows an empty site, and where other gates still answer', async () => {
  const place = await connect()
  expect(await place.isEmpty()).toBe(true)
  site.published_deploy = { id: 'd3' }
  expect(await place.isEmpty()).toBe(false)
  const deploy = (id: string, title: string | null, state = 'ready') => ({
    ...{
      id,
      title,
      state,
      deploy_ssl_url: `https://${id}--a-site.netlify.app`,
    },
  })
  deploys = [
    deploy('d6', place.gate),
    deploy('d5', 'other'),
    deploy('d4', place.gate),
    deploy('d3', null),
    deploy('d2', 'x', 'error'),
  ]
  expect(await place.earlier()).toEqual([
    'https://d5--a-site.netlify.app',
    'https://d3--a-site.netlify.app',
  ])
})

it('asks with the key what is missing for the login', async () => {
  const place = await connect()
  const asked: Request[] = []
  answers = (request) => {
    asked.push(request)
    return Response.json({ external: { google: false }, disable_signup: false })
  }
  expect((await place.missingForLogin()).join()).toContain('Google')
  expect(asked[0].url).toBe(
    'https://a-site.netlify.app/.netlify/identity/settings'
  )
  expect(asked[0].headers.get('authorization')).toBe(`Bearer ${KEY}`)
  site.identity_instance_id = null
  expect((await place.missingForLogin()).join()).toContain('Enable Identity')
})

it('refuses settings that it does not understand', async () => {
  for (const changed of [
    { site: 'a site/../x' },
    { site: undefined },
    { ways: [] },
    { ways: ['password'] },
    { color: 'red' },
  ])
    await expect(connect(changed)).rejects.toThrow('describes the place')
  expect(commands).toEqual([])
})

it('tells the gate where files are, and is another gate then', async () => {
  const place = await connect({}, program, 'https://files.test')
  await place.install()
  expect(deployed['netlify/edge-functions/review.js']).toContain(
    '"files":"https://files.test"'
  )
  expect(place.gate).not.toBe((await connect()).gate)
})
