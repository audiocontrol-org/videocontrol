/** Lets Tailscale say who sends a request from another device. */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { hasCode } from '@videocontrol/command'
import { readJson, readShape } from '@videocontrol/project'
import { z } from 'zod'
import { DIRECTOR } from '@/drivers/director'
import type { Login } from '@/gate'

const whoShape = z.object({
  /** A device with tags belongs to nobody. */
  Node: z.object({ Tags: z.array(z.string()).nullish() }),
  UserProfile: z.object({
    LoginName: z.string().min(1),
    DisplayName: z.string(),
  }),
})
type Who = z.output<typeof whoShape>

const run = promisify(execFile)

/** What Tailscale knows of an address with or without a port, as JSON. */
export async function askTailscale(address: string): Promise<string> {
  try {
    const { stdout } = await run('tailscale', ['whois', '--json', address])
    return stdout
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error
    throw new Error(
      'There is no command "tailscale". --tailnet needs it, to know who looks at the review',
      { cause: error }
    )
  }
}

const hostOf = (from: string): string => from.slice(0, from.lastIndexOf(':'))

/**
 * Whoever the tailnet lets through may look. Only devices of the person who runs
 * this command write, as the director. Throws if Tailscale does not answer.
 */
export async function tailnetLogin(
  own: string,
  ask = askTailscale
): Promise<Login> {
  const read = async (address: string): Promise<Who> =>
    readShape(
      whoShape,
      readJson(await ask(address), 'tailscale whois'),
      'tailscale whois'
    )
  const isPerson = ({ Node: { Tags } }: Who) => !Tags || Tags.length === 0
  const owner = await read(own)
  /** A device keeps its address, and a video is asked for in many parts. */
  const known = new Map<string, Who>()
  return {
    async whoIs(_request, from) {
      const host = hostOf(from)
      const who = known.get(host) ?? (await read(from))
      known.set(host, who)
      const { LoginName: id, DisplayName: name } = who.UserProfile
      return isPerson(owner) &&
        isPerson(who) &&
        id === owner.UserProfile.LoginName
        ? DIRECTOR
        : // The address of the account stays here
          {
            ...{ id: 'visitor', name },
            isDirector: false,
            mayWrite: false,
            isLoggedIn: false,
          }
    },
  }
}
