import { execFileSync } from 'node:child_process'

/** The sound of the example is generated and not in the repository. */
export default function makeSound(): void {
  execFileSync('pnpm', ['--filter', '@videocontrol/example-crossing', 'sound'])
}
