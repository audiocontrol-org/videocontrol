/** Runs the command of Netlify. */
import { runToEnd } from '@videocontrol/command'

/** What it says about an error, without the lines of its stack. */
const saidIn = (text: string): string =>
  text
    .split('\n')
    .map((line) => line.replace(/^[ ›»]+/, '').trim())
    .filter((line) => line !== '' && !line.startsWith('at '))
    .join('\n')

/** What "netlify" prints. Its own words are enough to know what went wrong. */
export async function runNetlify(
  args: string[],
  folder: string
): Promise<string> {
  const { isDone, out, err } = await runToEnd('netlify', args, {
    ...{ folder, patience: 300_000 },
    missing:
      'The command "netlify" is not installed. Install it with "npm install -g netlify-cli", and log in with "netlify login"',
  })
  if (isDone) return out
  const said = saidIn(err) || saidIn(out)
  throw new Error(
    args[0] === 'api' && said.includes('Not Found')
      ? 'Netlify does not know this site, or it belongs to another account than the one of "netlify status"'
      : `Netlify could not do "${args.slice(0, 2).join(' ')}": ${said}`
  )
}
