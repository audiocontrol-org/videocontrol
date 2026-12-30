import { expect, it } from 'vitest'
import { identityLogin, missingIn } from '@/drivers/netlify/login'

const ORIGIN = 'https://review.test'
const user = {
  ...{ id: 'u1', email: 'sam@e.st', confirmed_at: '2027-01-01T00:00:00Z' },
  user_metadata: { email: 'boss@e.st' },
}
function login(answer: Response | Error = Response.json(user)) {
  const asked: Request[] = []
  const service = identityLogin({
    ...{ origin: ORIGIN, ways: ['google', 'github'] },
    ask: async (request) => {
      asked.push(request)
      if (answer instanceof Error) throw answer
      return answer
    },
    passOn: async (request) => {
      asked.push(request)
      return new Response(null, { status: 302 })
    },
  })
  return { service, asked }
}

it('offers the ways that were chosen, and three addresses', () => {
  const { service } = login()
  expect(service.ways).toEqual([
    {
      name: 'Google',
      address: '/.netlify/identity/authorize?provider=google',
    },
    {
      name: 'GitHub',
      address: '/.netlify/identity/authorize?provider=github',
    },
  ])
  expect(service.paths).toEqual([
    '/.netlify/identity/authorize',
    '/.netlify/identity/callback',
    '/.netlify/identity/user',
  ])
})

it('asks the service itself who somebody is', async () => {
  const { service, asked } = login()
  expect(await service.prove('a.b-c_d')).toEqual({
    ...{ issuer: 'netlify', id: 'u1', email: 'sam@e.st', emailVerified: true },
  })
  expect(asked[0].url).toBe(`${ORIGIN}/.netlify/identity/user`)
  expect(asked[0].headers.get('authorization')).toBe('Bearer a.b-c_d')
})

it('does not take an address for confirmed that is not', async () => {
  for (const confirmed_at of [null, undefined, '']) {
    const { service } = login(Response.json({ ...user, confirmed_at }))
    expect(await service.prove('x')).toMatchObject({ emailVerified: false })
  }
})

it('confirms nobody whom the service does not know', async () => {
  for (const status of [400, 401, 403, 404])
    expect(
      await login(new Response('', { status })).service.prove('x')
    ).toBeUndefined()
  // It would be no header
  const { service, asked } = login()
  expect(await service.prove('x\ny')).toBeUndefined()
  expect(asked).toEqual([])
})

it('fails if the service does not answer, or answers something else', async () => {
  for (const answer of [
    new Error('down'),
    new Response('', { status: 503 }),
    new Response('', { status: 302 }),
    Response.json({ id: 'u1' }),
  ])
    await expect(login(answer).service.prove('x')).rejects.toThrow()
})

it('hands requests on without what logs people in here', async () => {
  const { service, asked } = login()
  await service.answer(
    new Request(`${ORIGIN}/.netlify/identity/callback?code=1`, {
      headers: { cookie: '__Host-review=a.b; other=1', accept: 'text/html' },
    })
  )
  expect(asked[0].url).toBe(`${ORIGIN}/.netlify/identity/callback?code=1`)
  expect(asked[0].headers.get('cookie')).toBe('other=1')
  expect(asked[0].headers.get('accept')).toBe('text/html')
  expect(asked[0].redirect).toBe('manual')
})

it('says what is missing before people can log in', () => {
  const place = 'https://app.netlify.com/projects/x'
  const ready = {
    external: { google: true, github: true },
    disable_signup: false,
  }
  const ways = ['google', 'github'] as const
  expect(missingIn(ready, ways, place)).toEqual([])
  expect(missingIn(undefined, ways, place).join()).toContain('Identity')
  const { external } = ready
  expect(
    missingIn(
      { ...ready, external: { ...external, github: false } },
      ways,
      place
    )
  ).toEqual([expect.stringContaining('GitHub')])
  expect(missingIn({ ...ready, disable_signup: true }, ways, place)).toEqual([
    expect.stringContaining('Open'),
  ])
})
