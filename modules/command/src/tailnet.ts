/** Finds this computer's address in its tailnet, a private network by Tailscale. */
import type { NetworkInterfaceInfo } from 'node:os'

type Interfaces = NodeJS.Dict<
  readonly Pick<NetworkInterfaceInfo, 'address' | 'family'>[]
>

/** Only Tailscale gives out IPv6 addresses that begin like this. */
const TAILSCALE = 'fd7a:115c:a1e0:'

/** Throws if there is none, so that nothing is shown to another network instead. */
export function tailnetAddress(interfaces: Interfaces): string {
  const own = Object.values(interfaces).find((addresses) =>
    addresses?.some(({ address }) => address.startsWith(TAILSCALE))
  )
  const found = own?.find(({ family }) => family === 'IPv4')
  if (found) return found.address
  throw new Error(
    'This computer has no address in a tailnet. Start Tailscale and log in, or leave out --tailnet'
  )
}
