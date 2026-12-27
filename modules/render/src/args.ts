/** Reads the words of a command line. */
import { parseArgs } from 'node:util'

export const HELP = `Shows and renders an animated scene that is written in code.

  videocontrol preview [scene.ts] [--no-open]
      Shows the scene with its sound in your browser, until Ctrl+C.
      --no-open only prints the address.

  videocontrol frame [scene.ts] --at 82.6 --out picture.png
      Writes the picture that the preview shows at a time in seconds.

  videocontrol render [scene.ts] [--from 62] [--to 91] --out video.mp4
      Writes a video with its sound: all of the scene, or a part of it.

The scene is the file scene.ts in the current folder unless you name another.

Example:
  videocontrol render --from 62 --to 91 --out chorus.mp4
`

export type Command =
  | { name: 'help' }
  | { name: 'preview'; sceneFile: string; open: boolean }
  | { name: 'frame'; sceneFile: string; at: string; out: string }
  | {
      name: 'render'
      sceneFile: string
      from?: string
      to?: string
      out: string
    }

/** The options of each command, and a value for those that need one. */
const COMMANDS: Record<string, Record<string, string | undefined>> = {
  preview: { 'no-open': undefined },
  frame: { at: '82.6', out: 'picture.png' },
  render: { from: '62', to: '91', out: 'video.mp4' },
}

const SEE_HELP = 'See "videocontrol --help".'

interface Words {
  sceneFile: string
  options: ReadonlyMap<string, string>
}

function readWords(name: string, args: string[]): Words {
  const known = new Map(Object.entries(COMMANDS[name]))
  const { tokens } = parseArgs({
    args,
    options: Object.fromEntries(
      [...known].map(([option, example]) => [
        option,
        { type: example === undefined ? 'boolean' : 'string' } as const,
      ])
    ),
    // Its own errors do not say what to do. The checks are below
    strict: false,
    tokens: true,
  })
  const scenes: string[] = []
  const options = new Map<string, string>()
  for (const token of tokens) {
    if (token.kind === 'positional') scenes.push(token.value)
    if (token.kind !== 'option') continue
    const { rawName, value } = token
    if (!known.has(token.name)) {
      throw new Error(`"${name}" has no option ${rawName}. ${SEE_HELP}`)
    }
    if (options.has(token.name)) {
      throw new Error(`${rawName} is given twice`)
    }
    const example = known.get(token.name)
    if (example === undefined && value !== undefined) {
      throw new Error(`${rawName} takes no value`)
    }
    // An option in the place of a value means that the value was forgotten
    if (example !== undefined && (!value || value.startsWith('--'))) {
      throw new Error(`${rawName} needs a value, such as ${rawName} ${example}`)
    }
    options.set(token.name, value ?? '')
  }
  if (scenes.length > 1) {
    throw new Error(
      `Only one scene can be named, not ${scenes.map((scene) => `"${scene}"`).join(' and ')}. A path with spaces needs quote marks.`
    )
  }
  return { sceneFile: scenes[0] ?? 'scene.ts', options }
}

/** Reads what comes after "videocontrol". Throws what a person can correct. */
export function readCommand(args: string[]): Command {
  const [name, ...rest] = args
  if (name === undefined || args.includes('--help') || args.includes('-h')) {
    return { name: 'help' }
  }
  if (!Object.hasOwn(COMMANDS, name)) {
    const names = Object.keys(COMMANDS).join(', ')
    throw new Error(`There is no command "${name}", only ${names}. ${SEE_HELP}`)
  }
  const { sceneFile, options } = readWords(name, rest)

  function needed(option: string): string {
    const value = options.get(option)
    if (value !== undefined) return value
    throw new Error(
      `"${name}" needs --${option}, such as --${option} ${COMMANDS[name][option]}`
    )
  }

  if (name === 'preview') {
    return { name, sceneFile, open: !options.has('no-open') }
  }
  if (name === 'frame') {
    return { name, sceneFile, at: needed('at'), out: needed('out') }
  }
  return {
    name: 'render',
    sceneFile,
    from: options.get('from'),
    to: options.get('to'),
    out: needed('out'),
  }
}
