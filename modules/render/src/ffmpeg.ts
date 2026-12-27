/** Runs ffmpeg on bytes that are made while it works. */
import { spawn } from 'node:child_process'
import { startError } from '@/shared/startError'

export interface Ffmpeg {
  /** Resolves when ffmpeg has taken the bytes. */
  write(bytes: Buffer): Promise<void>
  /** Ends the input and waits for the file. */
  finish(): Promise<void>
  stop(): Promise<void>
}

/** What to tell a person when ffmpeg has ended without a finished file. */
export function endError(end: number | string | null, message: string): Error {
  return new Error(
    message.includes('No space left on device')
      ? 'The disk is full, so ffmpeg could not finish the file'
      : `ffmpeg failed (${end}): ${message}`
  )
}

export function startFfmpeg(args: string[]): Ffmpeg {
  const child = spawn('ffmpeg', ['-v', 'error', '-y', ...args], {
    stdio: ['pipe', 'ignore', 'pipe'],
  })
  const kill = () => void child.kill('SIGKILL')
  // Otherwise ffmpeg would go on with what it has when Node ends at once
  process.prependOnceListener('exit', kill)
  const messages: Buffer[] = []
  child.stderr.on('data', (data: Buffer) => messages.push(data))
  const ended = new Promise<void>((done, fail) => {
    child.on('error', (error) => fail(startError('ffmpeg', error)))
    child.on('close', (status, signal) => {
      process.off('exit', kill)
      if (status === 0) return done()
      const message = Buffer.concat(messages).toString().trim()
      fail(endError(signal ?? status, message))
    })
  })
  // Whoever waits for the end gets the error. Until then it is not unhandled
  ended.catch(() => undefined)
  // A failed write is only a sign that ffmpeg has ended, which says why
  child.stdin.on('error', () => undefined)

  return {
    async write(bytes) {
      const taken = await new Promise<boolean>((done) =>
        child.stdin.write(bytes, (error) => done(!error))
      )
      if (taken) return
      await ended
      throw new Error('ffmpeg ended before it had all pictures')
    },
    finish() {
      child.stdin.end()
      return ended
    },
    async stop() {
      kill()
      await ended.catch(() => undefined)
    },
  }
}
