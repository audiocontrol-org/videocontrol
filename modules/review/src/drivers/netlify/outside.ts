/** Runs the command of Netlify. */
import { execFile } from 'node:child_process'
import { hasCode } from '@videocontrol/command'

/** What it says about an error, without the lines of its stack. */
const saidIn = (text: string): string =>
  text
    .split('\n')
    .map((line) => line.replace(/^[ ›»]+/, '').trim())
    .filter((line) => line !== '' && !line.startsWith('at '))
    .join('\n')

/** What "netlify" prints. Its own words are enough to know what went wrong. */
export const runNetlify = (args: string[], folder: string): Promise<string> =>
  new Promise((done, fail) => {
    const settings = {
      cwd: folder,
      maxBuffer: 64 * 1024 * 1024,
      timeout: 300_000,
    }
    const child = execFile('netlify', args, settings, (error, out, err) => {
      if (!error) return done(out)
      if (hasCode(error, 'ENOENT')) {
        return fail(
          new Error(
            'The command "netlify" is not installed. Install it with "npm install -g netlify-cli", and log in with "netlify login"'
          )
        )
      }
      const said = saidIn(err) || saidIn(out)
      fail(
        new Error(
          args[0] === 'api' && said.includes('Not Found')
            ? 'Netlify does not know this site, or it belongs to another account than the one of "netlify status"'
            : `Netlify could not do "${args.slice(0, 2).join(' ')}": ${said}`
        )
      )
    })
    // Nobody could answer if it asked something
    child.stdin?.end()
  })
