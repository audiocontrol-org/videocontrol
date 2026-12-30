import { copyFile, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'

/**
 * Packs the modules that other projects install into a folder. The names of the
 * files have no version, so that a project need not change with each one.
 */

const MODULES = './modules/{video-core,animation,render,project,review}'

const [, , folder] = process.argv
if (folder === undefined || !isAbsolute(folder)) {
  throw new Error('Give the full path of the folder for the packages')
}

const packed = await mkdtemp(join(tmpdir(), 'packed-'))
try {
  const args = ['exec', 'pnpm', 'pack', '--pack-destination', packed]
  const { status, error } = spawnSync('pnpm', ['--filter', MODULES, ...args], {
    stdio: 'inherit',
  })
  if (error) throw error
  if (status !== 0) throw new Error('The modules could not be packed')
  await mkdir(folder, { recursive: true })
  for (const file of await readdir(packed)) {
    const name = file.replace(/-\d+\.\d+\.\d+.*(?=\.tgz$)/, '')
    await copyFile(join(packed, file), join(folder, name))
    console.log(`Wrote ${join(folder, name)}`)
  }
} finally {
  await rm(packed, { recursive: true, force: true })
}
