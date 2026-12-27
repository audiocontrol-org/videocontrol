import { execFileSync } from 'node:child_process'

/** Makes what the tests need and what is not in the repository. */
export default function prepare(): void {
  const run = (name: string, script: string) =>
    execFileSync('pnpm', ['--filter', `@videocontrol/${name}`, script])
  run('example-crossing', 'sound')
  // The tests of the commands run what is built
  run('render', 'build')
}
