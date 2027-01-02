#!/usr/bin/env node
/** The command "videocontrol-review". */
import { readdirSync } from 'node:fs'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { openInBrowser, watchInterrupts } from '@videocontrol/command'
import { run } from '@/commands'
import { netlifyDriver } from '@/drivers/netlify/netlify'
import { runNetlify } from '@/drivers/netlify/outside'
import { r2Driver } from '@/drivers/r2/r2'
import { claudeScreener } from '@/screeners/claude'
import { keysFolder } from '@/keys'
import { patiently } from '@/patiently'

/** What was built beside this file. */
const built = (path: string): string =>
  fileURLToPath(new URL(path, import.meta.url))
const filesIn = (folder: string): ReadonlyMap<string, string> =>
  new Map(
    readdirSync(built(folder)).map((name) => [name, built(`${folder}/${name}`)])
  )

// Node waits a quarter of a second for a connection, which is too short for many
setDefaultAutoSelectFamilyAttemptTimeout(5_000)

/** Asks again if the line breaks, and gives up if nothing comes for so long. */
const askFor = (minutes: number) =>
  patiently((request) =>
    fetch(request, { signal: AbortSignal.timeout(minutes * 60_000) })
  )

const pages = filesIn('./page')
const netlify = netlifyDriver({
  program: { gate: built('./gate/gate.js'), door: filesIn('./door'), pages },
  run: runNetlify,
  // Nothing takes longer, unless the line is dead
  ask: askFor(2),
  wait: (milliseconds) => setTimeout(milliseconds),
})

// A whole video goes in one request
const r2 = r2Driver({ ask: askFor(30) })

const { stop, status } = watchInterrupts(process)
const result = await run(process.argv.slice(2), {
  here: process.cwd(),
  out: process.stdout,
  err: process.stderr,
  stop,
  openInBrowser,
  ...{ drivers: [netlify], filesDrivers: [r2], pages },
  keys: keysFolder(process.env),
  screener: claudeScreener,
})
process.exit(result === 0 ? 0 : (status() ?? result))
