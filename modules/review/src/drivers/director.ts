import type { Account } from '@/view'

/** The one who runs the command. Nobody else can write without a real login. */
export const DIRECTOR: Account = {
  ...{ id: 'director', name: 'The director' },
  ...{ isDirector: true, mayWrite: true, isLoggedIn: false },
}
