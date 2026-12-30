import { execFileSync } from 'node:child_process'

/** The tests show the pages as they are built. */
export default function prepare(): void {
  execFileSync('pnpm', ['--filter', '@videocontrol/review', 'build'])
}
