/** Logging in with what Netlify calls "Identity". */
import { z } from 'zod'
import type { LoginService } from '@/login'
import { withoutSession } from '@/session'

const IDENTITY = '/.netlify/identity'
export const SETTINGS_PATH = `${IDENTITY}/settings`

const NAMES = { google: 'Google', github: 'GitHub' } as const
export const wayShape = z.enum(['google', 'github'])
export type NetlifyWay = z.output<typeof wayShape>

/** All that it could do besides. Nobody may reach that through the gate. */
export const CLOSED: readonly string[] = [
  ...[
    ...['', '/', '/settings', '/signup', '/token', '/recover', '/verify'],
    ...['/logout', '/invite', '/magiclink', '/otp', '/admin/users'],
    ...['/user/', '/authorize/', '/%75ser', '/.well-known/jwks.json'],
  ].map((path) => `${IDENTITY}${path}`),
  ...['/.netlify/blobs', '/.netlify/functions/x', '/.netlify/scripts/x'],
]

const userShape = z.object({
  id: z.string().min(1),
  email: z.string(),
  confirmed_at: z.string().nullish(),
})

export function identityLogin({
  origin,
  ways,
  ask,
  passOn,
}: {
  origin: string
  ways: readonly NetlifyWay[]
  ask(request: Request): Promise<Response>
  /** Lets Netlify itself answer. */
  passOn(request: Request): Promise<Response>
}): LoginService {
  return {
    ways: ways.map((way) => ({
      name: NAMES[way],
      address: `${IDENTITY}/authorize?provider=${way}`,
    })),
    paths: ['authorize', 'callback', 'user'].map(
      (name) => `${IDENTITY}/${name}`
    ),
    proofIn: 'access_token',
    answer: (request) => passOn(withoutSession(request)),
    async prove(proof) {
      if (!/^[\w.~+/=-]+$/.test(proof)) return undefined
      const answer = await ask(
        new Request(`${origin}${IDENTITY}/user`, {
          headers: { Authorization: `Bearer ${proof}` },
          redirect: 'manual',
        })
      )
      if (answer.status >= 400 && answer.status < 500) return undefined
      if (!answer.ok) throw new Error(`Identity answered ${answer.status}`)
      // What the person can write there by themselves is left out
      const { id, email, confirmed_at } = userShape.parse(await answer.json())
      return {
        ...{ issuer: 'netlify', id, email },
        emailVerified: Boolean(confirmed_at),
      }
    },
  }
}

const settingsShape = z.object({
  external: z.record(z.string(), z.unknown()),
  disable_signup: z.boolean(),
})

/** What the owner still has to do on Netlify's website. */
export function missingIn(
  settings: unknown,
  ways: readonly NetlifyWay[],
  admin: string
): readonly string[] {
  if (settings === undefined) {
    return [`Enable Identity for this site: ${admin}/configuration/identity`]
  }
  const { external, disable_signup } = settingsShape.parse(settings)
  return [
    ...ways
      .filter((way) => external[way] !== true)
      .map(
        (way) =>
          `Add ${NAMES[way]} under "Registration", "External providers": ${admin}/configuration/identity`
      ),
    ...(disable_signup
      ? [
          `Set "Registration" to "Open". Only those you invite can see the review all the same: ${admin}/configuration/identity`,
        ]
      : []),
  ]
}
