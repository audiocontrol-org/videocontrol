#!/usr/bin/env node
/** The command "videocontrol". */
import { run } from '@/commands'
import { watchInterrupts } from '@/interrupt'
import { openInBrowser } from '@/openInBrowser'

const { stop, status } = watchInterrupts(process)
const result = await run(process.argv.slice(2), {
  out: process.stdout,
  err: process.stderr,
  stop,
  openInBrowser,
})
process.exit(result === 0 ? 0 : (status() ?? result))
