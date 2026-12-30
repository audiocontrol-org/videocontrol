#!/usr/bin/env node
/** The command "videocontrol-review". */
import { readdirSync } from 'node:fs'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { openInBrowser, watchInterrupts } from '@videocontrol/command'
import { run } from '@/commands'
import { netlifyDriver } from '@/drivers/netlify/netlify'
import { runNetlify } from '@/drivers/netlify/outside'
import { keysFolder } from '@/keys'

/** What was built beside this file. */
const built = (path: string): string =>
  fileURLToPath(new URL(path, import.meta.url))
const filesIn = (folder: string): ReadonlyMap<string, string> =>
  new Map(
    readdirSync(built(folder)).map((name) => [name, built(`${folder}/${name}`)])
  )

const pages = filesIn('./page')
const netlify = netlifyDriver({
  program: { gate: built('./gate/gate.js'), door: filesIn('./door'), pages },
  run: runNetlify,
  // Nothing takes longer, unless the line is dead
  ask: (request) => fetch(request, { signal: AbortSignal.timeout(120_000) }),
  wait: (milliseconds) => setTimeout(milliseconds),
})

const { stop, status } = watchInterrupts(process)
const result = await run(process.argv.slice(2), {
  here: process.cwd(),
  out: process.stdout,
  err: process.stderr,
  stop,
  openInBrowser,
  ...{ drivers: [netlify], keys: keysFolder(process.env), pages },
})
process.exit(result === 0 ? 0 : (status() ?? result))
