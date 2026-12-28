/**
 * Works for about 1.5 s within a limit in milliseconds, in many short steps, so
 * that a part of the work is still to be done after a pause of the process.
 */
import { setTimeout as wait } from 'node:timers/promises'
import { errorMessage } from '@videocontrol/video-core'
import { within } from '@/limit'

async function work(): Promise<string> {
  console.log('begun')
  for (let step = 0; step < 30; step++) await wait(50)
  return 'finished'
}

try {
  console.log(await within(Number(process.argv[2]), 'It was not done', work()))
} catch (error) {
  console.log(errorMessage(error))
}
