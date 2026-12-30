import { execFileSync } from 'node:child_process'

/** The tests run what is built. */
export default function prepare(): void {
  execFileSync('pnpm', ['--filter', '@videocontrol/project', 'build'])
}
