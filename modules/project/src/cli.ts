#!/usr/bin/env node
/** The command "videocontrol-project". */
import { run } from '@/commands'
import { trackedIn } from '@/git'

process.exitCode = await run(process.argv.slice(2), {
  here: process.cwd(),
  out: process.stdout,
  err: process.stderr,
  now: () => new Date(),
  trackedIn,
})
