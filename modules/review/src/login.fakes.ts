/** A login service for tests. A proof is what it would vouch for, as JSON. */
import type { LoginService, Proven } from '@/login'

export interface FakeLogin extends LoginService {
  answers: boolean
}

export const proven = (email: string, rest: Partial<Proven> = {}): Proven => ({
  ...{ issuer: 'test', id: `id of ${email}`, email, emailVerified: true },
  ...rest,
})
export const proofOf = (who: Proven): string => `made-up ${JSON.stringify(who)}`

export function fakeLogin(): FakeLogin {
  const service: FakeLogin = {
    answers: true,
    ways: [{ name: 'Sam', address: '/made-up/login?as=sam@example.com' }],
    paths: ['/made-up/login'],
    proofIn: 'proof',
    async answer(request) {
      const email = new URL(request.url).searchParams.get('as') ?? ''
      const proof = encodeURIComponent(proofOf(proven(email)))
      return new Response(null, {
        ...{ status: 302, headers: { Location: `/#proof=${proof}` } },
      })
    },
    async prove(proof) {
      if (!service.answers) throw new Error('No answer: secret')
      return proof.startsWith('made-up ')
        ? JSON.parse(proof.slice('made-up '.length))
        : undefined
    },
  }
  return service
}
