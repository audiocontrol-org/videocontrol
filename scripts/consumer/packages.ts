/** What has to be in the packages, and where they have to be installed. */
import { readdirSync } from 'node:fs'
import { access, readdir, realpath } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { isObject } from '@/modules/animation/src/check'
import { isInRepository, REPOSITORY, run } from '@/scripts/consumer/run'

interface Expected {
  /** Files that nothing in package.json names. */
  files: readonly string[]
  commands: readonly string[]
}

/** The files of the standard set, as they are here. */
const STANDARD = ['process', 'creative'].flatMap((kind) =>
  readdirSync(join(REPOSITORY, 'modules/project/standard', kind)).map(
    (name) => `standard/${kind}/${name}`
  )
)

const PACKAGES: Readonly<Record<string, Expected>> = {
  '@videocontrol/video-core': { files: [], commands: [] },
  '@videocontrol/animation': { files: [], commands: [] },
  '@videocontrol/render': {
    files: [
      'README.md',
      'dist/page/index.html',
      'dist/page/main.js',
      'dist/page/preview.css',
      'dist/page/preview.html',
      'dist/page/preview.js',
    ],
    commands: ['videocontrol'],
  },
  '@videocontrol/project': {
    files: ['README.md', 'guide.md', 'skill/SKILL.md', ...STANDARD],
    commands: ['videocontrol-project'],
  },
  '@videocontrol/review': {
    files: [
      'README.md',
      ...['door', 'page'].flatMap((folder) =>
        [
          ...['archivo.woff2', 'archivo-LICENSE', 'icon.svg'],
          ...['base.css', 'film.css'],
        ].map((file) => `dist/${folder}/${file}`)
      ),
      'dist/door/door.css',
      'dist/door/door.js',
      'dist/door/index.html',
      'dist/door/notice.html',
      'dist/door/watch.css',
      'dist/door/watch.html',
      'dist/door/watch.js',
      'dist/gate/gate.js',
      'dist/page/index.html',
      'dist/page/map.css',
      'dist/page/page.css',
      'dist/page/video.css',
      'dist/page/page.js',
    ],
    commands: ['videocontrol-review'],
  },
}

/** All that a package may hold. For a file by others, add its license too. */
const ALLOWED = [
  /^(LICENSE|README\.md|package\.json)$/,
  /^(guide|skill\/SKILL|standard\/(process|creative)\/[a-z-]+)\.md$/,
  /^dist\/(door|page)\/(archivo\.woff2|archivo-LICENSE|icon\.svg)$/,
  /^dist\/(?!test\/).*(?<!\.test|\.fakes)\.(js|d\.ts|html|css)$/,
]

/** All paths in a part of package.json, such as in "exports". */
function pathsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value.replace(/^\.\//, '')]
  return isObject(value) ? Object.values(value).flatMap(pathsIn) : []
}

function violationsOf(
  manifest: Record<string, unknown>,
  files: readonly string[],
  expected: Expected
): string[] {
  const { main, types, exports, bin } = manifest
  const commands = isObject(bin) ? Object.keys(bin) : []
  const needed = [
    'LICENSE',
    ...expected.files,
    ...pathsIn({ main, types, exports, bin }),
  ]
  return [
    ...expected.commands
      .filter((command) => !commands.includes(command))
      .map((command) => `its package.json has no command "${command}"`),
    ...[...new Set(needed)]
      .filter((file) => !files.includes(file))
      .map((file) => `the file ${file} is missing`),
    ...files
      .filter((file) => !ALLOWED.some((pattern) => pattern.test(file)))
      .map(
        (file) =>
          `the file ${file} is not one that it may hold. A file by others needs its license beside it`
      ),
  ]
}

/** Checks the contents of all packages in a folder, and prints them. */
export async function checkTarballs(folder: string): Promise<string[]> {
  const violations: string[] = []
  const found = new Set<string>()
  for (const tarball of await readdir(folder)) {
    const path = join(folder, tarball)
    const listing = await run(folder, 'tar', ['-tzf', path])
    const files = listing
      .split('\n')
      .filter((line) => line !== '')
      .map((line) => line.replace(/^package\//, ''))
    const manifest: unknown = JSON.parse(
      await run(folder, 'tar', ['-xzOf', path, 'package/package.json'])
    )
    if (!isObject(manifest)) throw new Error(`${tarball} has no package.json`)
    const name = String(manifest.name)
    found.add(name)
    console.log(`${tarball}:\n${files.map((file) => `  ${file}`).join('\n')}`)
    const expected = PACKAGES[name]
    const problems = expected
      ? violationsOf(manifest, files, expected)
      : ['the check does not know this package']
    violations.push(...problems.map((problem) => `${name}: ${problem}`))
  }
  for (const name of Object.keys(PACKAGES)) {
    if (!found.has(name)) violations.push(`${name} was not packed`)
  }
  return violations
}

export const exists = (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false
  )

/** The real folders in which a project and its packages find a package. */
async function placesOf(name: string, project: string): Promise<Set<string>> {
  const modules = join(project, 'node_modules')
  const folders = [modules]
  for (const user of Object.keys(PACKAGES)) {
    const place = join(modules, user)
    // What a package needs lies beside it: from .../node_modules/@scope/name,
    // that is two folders up
    if (await exists(place)) {
      folders.push(dirname(dirname(await realpath(place))))
    }
  }
  const places = new Set<string>()
  for (const folder of folders) {
    const place = join(folder, name)
    if (await exists(place)) places.add(await realpath(place))
  }
  return places
}

/** Checks that each package is there once, and not linked to this repository. */
export async function checkPlaces(project: string): Promise<string[]> {
  const violations: string[] = []
  for (const name of Object.keys(PACKAGES)) {
    const places = [...(await placesOf(name, project))]
    if (places.length !== 1) {
      violations.push(
        `${name} must be installed once, not ${places.length} times: ${places.join(', ')}`
      )
    }
    for (const place of places.filter(isInRepository)) {
      violations.push(`${name} is installed inside the repository, at ${place}`)
    }
  }
  return violations
}
