import { describe, expect, it, vi } from 'vitest'
import { tailnetLogin } from '@/drivers/tailnet'

const who = (login: string, tags?: string[]) =>
  JSON.stringify({
    Node: { ID: 1, Tags: tags },
    UserProfile: { ID: 7, LoginName: login, DisplayName: 'Mx Somebody' },
  })
const DEVICES: Record<string, string> = {
  '100.64.0.1': who('robin@example.com'),
  '100.64.0.2': who('robin@example.com'),
  '100.64.0.3': who('sam@example.com'),
  '100.64.0.4': who('robin@example.com', ['tag:server']),
}
const request = new Request('http://review.test/')
const ask = async (address: string) => {
  const found = DEVICES[address.replace(/:\d+$/, '')]
  if (found === undefined) throw new Error('Nobody has this address')
  return found
}

describe('the login of a tailnet', () => {
  it('lets the devices of its own person write, and others only look', async () => {
    const { whoIs } = await tailnetLogin('100.64.0.1', ask)
    const from = (address: string) => whoIs(request, `${address}:50000`)
    expect(await from('100.64.0.2')).toMatchObject({
      ...{ id: 'director', isDirector: true, mayWrite: true },
    })
    for (const other of ['100.64.0.3', '100.64.0.4'])
      expect(await from(other)).toMatchObject({
        ...{ id: 'visitor', isDirector: false, mayWrite: false },
      })
    // Nor does it give away an address
    expect(JSON.stringify(await from('100.64.0.3'))).not.toContain('@example')
    await expect(from('100.64.0.9')).rejects.toThrow()
  })

  it('lets nobody write if this computer has tags', async () => {
    const { whoIs } = await tailnetLogin('100.64.0.4', ask)
    for (const address of ['100.64.0.2', '100.64.0.4'])
      expect(await whoIs(request, `${address}:50000`)).toMatchObject({
        mayWrite: false,
      })
  })

  it('asks once for each device', async () => {
    const asked = vi.fn(ask)
    const { whoIs } = await tailnetLogin('100.64.0.1', asked)
    for (const port of [1, 2, 3]) await whoIs(request, `100.64.0.2:${port}`)
    expect(asked).toHaveBeenCalledTimes(2)
  })
})
