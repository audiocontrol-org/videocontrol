import { describe, expect, it } from 'vitest'
import { tailnetAddress } from './tailnet'

const at = (...addresses: string[]) =>
  addresses.map((address) => ({
    address,
    family: address.includes(':') ? ('IPv6' as const) : ('IPv4' as const),
  }))
const others = {
  lo0: at('127.0.0.1', '::1'),
  en0: at('fe80::1', '192.168.1.20'),
  // A phone company can use the same range as Tailscale
  en5: at('100.70.0.9'),
}

describe('tailnetAddress', () => {
  it('is the one that Tailscale gave to this computer', () => {
    const utun4 = at('fe80::2', 'fd7a:115c:a1e0::1234:5678', '100.101.102.103')
    expect(tailnetAddress({ ...others, utun4 })).toBe('100.101.102.103')
  })

  it('is never that of another network', () => {
    expect(() => tailnetAddress(others)).toThrow('Start Tailscale')
  })
})
