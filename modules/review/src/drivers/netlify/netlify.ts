/** Puts a review on Netlify, with the command that Netlify offers. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readJson, readShape } from '@videocontrol/project'
import { z } from 'zod'
import type { OnlinePlace, ReviewDriver } from '@/drivers/driver'
import {
  CLOSED,
  missingIn,
  SETTINGS_PATH,
  wayShape,
} from '@/drivers/netlify/login'
import { hashOf } from '@/store'
import { inNewFolder } from '@/inNewFolder'
import { requestWith, storeAt, STORE_PATH } from '@/storeOver'

/** The built files of this package, by their names. */
export interface Program {
  /** The path of what runs at Netlify. */
  gate: string
  door: ReadonlyMap<string, string>
  pages: ReadonlyMap<string, string>
}

export interface Outside {
  program: Program
  /** Runs "netlify" in a folder, and returns what it prints. */
  run(args: string[], folder: string): Promise<string>
  ask(request: Request): Promise<Response>
  wait(milliseconds: number): Promise<void>
}

const settingsShape = z.strictObject({
  driver: z.literal('netlify'),
  site: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*$/, 'must be the name of a site at Netlify'),
  ways: z.array(wayShape).min(1),
})

const siteShape = z.object({
  id: z.string(),
  ssl_url: z.url({ protocol: /^https$/ }),
  admin_url: z.url(),
  published_deploy: z.unknown(),
  identity_instance_id: z.string().nullish(),
})
const deploysShape = z.array(
  z.object({
    title: z.string().nullish(),
    state: z.string(),
    deploy_ssl_url: z.string(),
  })
)

const CONFIGURATION = `[build]
publish = "site"
edge_functions = "netlify/edge-functions"
`

/** Each deployment costs requests, and only the newest have not been tried. */
const MOST_EARLIER = 3

/** So many answers of the new gate mean that the old one is gone. */
const IN_A_ROW = 10

async function inBase64(
  files: ReadonlyMap<string, string>
): Promise<Record<string, string>> {
  const entries = [...files].sort(([one], [other]) => (one < other ? -1 : 1))
  return Object.fromEntries(
    await Promise.all(
      entries.map(async ([name, path]) => [
        name,
        (await readFile(path)).toString('base64'),
      ])
    )
  )
}

export const netlifyDriver = (outside: Outside): ReviewDriver => ({
  name: 'netlify',
  async connect(given, keyOf, files) {
    const { site, ways } = readShape(
      settingsShape,
      given,
      'The file that describes the place'
    )
    const { program, run, ask, wait } = outside
    const api = async <Shape extends z.ZodType>(
      name: string,
      data: Record<string, unknown>,
      shape: Shape
    ) => {
      const args = ['api', name, '--data', JSON.stringify(data)]
      const from = `Netlify's answer to ${name}`
      return readShape(shape, readJson(await run(args, tmpdir()), from), from)
    }
    const readSite = () =>
      api('getSite', { site_id: `${site}.netlify.app` }, siteShape)
    const { id, ssl_url: address, admin_url: admin } = await readSite()

    const key = await keyOf(site)
    const parts = {
      ...{ keyHash: await hashOf(key), ways, files },
      door: await inBase64(program.door),
    }
    const code = await readFile(program.gate, 'utf8')
    const pages = await inBase64(program.pages)
    const gate = await hashOf(
      JSON.stringify({ parts, code, pages, CONFIGURATION })
    )
    const settings = JSON.stringify({ gate, ...parts })
    const store = storeAt({ address, key, ask })

    const place: OnlinePlace = {
      ...{ address, gate, store, ask },
      closed: [...CLOSED, STORE_PATH],
      isEmpty: async () => !(await readSite()).published_deploy,
      async install() {
        await inNewFolder(async (folder) => {
          const functions = join(folder, 'netlify/edge-functions')
          await mkdir(functions, { recursive: true })
          await mkdir(join(folder, 'site'))
          await writeFile(join(folder, 'netlify.toml'), CONFIGURATION)
          await writeFile(
            join(folder, 'site/robots.txt'),
            'User-agent: *\nDisallow: /\n'
          )
          await writeFile(
            join(functions, 'review.js'),
            `globalThis.videocontrolReview = ${settings}\n${code}`
          )
          // With "--json" it does not say what is wrong
          const how = ['--prod', '--no-build', '--message', gate]
          await run(['deploy', ...how, '--site', id], folder)
        })
        // An error only means that it is not there yet
        const answers = () =>
          store.gateThere().then(
            (there) => there === gate,
            () => false
          )
        // Netlify's servers do not change at the same moment
        for (let tries = 0, inARow = 0; tries < 120; tries += 1) {
          inARow = (await answers()) ? inARow + 1 : 0
          if (inARow === IN_A_ROW) return
          await wait(500)
        }
        throw new Error(`The new login does not answer at ${address}`)
      },
      async earlier() {
        const data = { site_id: id, per_page: 100 }
        const deploys = await api('listSiteDeploys', data, deploysShape)
        return deploys
          .filter(({ state, title }) => state === 'ready' && title !== gate)
          .slice(0, MOST_EARLIER)
          .map((one) => one.deploy_ssl_url)
      },
      async missingForLogin() {
        const { identity_instance_id: identity } = await readSite()
        if (!identity) return missingIn(undefined, ways, admin)
        const answer = await ask(requestWith(key, `${address}${SETTINGS_PATH}`))
        if (!answer.ok) {
          throw new Error(`The login service answered ${answer.status}`)
        }
        return missingIn(await answer.json(), ways, admin)
      },
    }
    return place
  },
})
