#!/usr/bin/env node
/** The command "videocontrol-review". */
import { openInBrowser, watchInterrupts } from '@videocontrol/command'
import { run } from '@/commands'

const { stop, status } = watchInterrupts(process)
const result = await run(process.argv.slice(2), {
  here: process.cwd(),
  out: process.stdout,
  err: process.stderr,
  stop,
  openInBrowser,
})
process.exit(result === 0 ? 0 : (status() ?? result))
