/** Reads the words of a command line. */
import { parseArgs } from 'node:util'

/** What was given to a command, by the names of its options. */
interface Words {
  sceneFile: string
  has(option: string): boolean
  get(option: string): string | undefined
  /** Throws if the option is not there. */
  need(option: string): string
}

interface Option {
  /** A value to show. An option without one takes no value. */
  example?: string
  needed?: boolean
}

interface Entry {
  about: readonly string[]
  options: Readonly<Record<string, Option>>
}

/** All there is to know of each command: its help, options and result. */
const COMMANDS = {
  preview: {
    about: [
      'Shows the scene with its sound in your browser, until Ctrl+C.',
      '--no-open only prints the address.',
    ],
    options: { 'no-open': {} },
    read: ({ sceneFile, has }: Words) => ({
      name: 'preview' as const,
      sceneFile,
      open: !has('no-open'),
    }),
  },
  frame: {
    about: ['Writes the picture that the preview shows at a time in seconds.'],
    options: {
      at: { example: '82.6', needed: true },
      out: { example: 'picture.png', needed: true },
    },
    read: ({ sceneFile, need }: Words) => ({
      name: 'frame' as const,
      sceneFile,
      at: need('at'),
      out: need('out'),
    }),
  },
  render: {
    about: [
      'Writes a video with its sound: all of the scene, or a part of it.',
    ],
    options: {
      from: { example: '62' },
      to: { example: '91' },
      out: { example: 'video.mp4', needed: true },
    },
    read: ({ sceneFile, get, need }: Words) => ({
      name: 'render' as const,
      sceneFile,
      from: get('from'),
      to: get('to'),
      out: need('out'),
    }),
  },
}

type CommandName = keyof typeof COMMANDS

export type Command =
  | { name: 'help' }
  | ReturnType<(typeof COMMANDS)[CommandName]['read']>

/** An option as a person writes it, such as "--at 82.6". */
const written = (option: string, { example }: Option): string =>
  example === undefined ? `--${option}` : `--${option} ${example}`

function helpOf([name, { about, options }]: [string, Entry]): string {
  const words = Object.entries(options).map(([option, details]) => {
    const text = written(option, details)
    return details.needed ? text : `[${text}]`
  })
  const usage = `  videocontrol ${name} [scene.ts] ${words.join(' ')}`
  return [usage, ...about.map((line) => `      ${line}`)].join('\n')
}

export const HELP = `Shows and renders an animated scene that is written in code.

${Object.entries(COMMANDS).map(helpOf).join('\n\n')}

The scene is the file scene.ts in the current folder unless you name another.

Example:
  videocontrol render --from 62 --to 91 --out chorus.mp4
`

const SEE_HELP = 'See "videocontrol --help".'

const isCommand = (name: string): name is CommandName =>
  Object.hasOwn(COMMANDS, name)

function readWords(name: string, { options }: Entry, args: string[]): Words {
  const known = new Map(Object.entries(options))
  const { tokens } = parseArgs({
    args,
    options: Object.fromEntries(
      [...known].map(([option, { example }]) => [
        option,
        { type: example === undefined ? 'boolean' : 'string' } as const,
      ])
    ),
    // Its own errors do not say what to do. The checks are below
    strict: false,
    tokens: true,
  })
  const scenes: string[] = []
  const given = new Map<string, string>()
  for (const token of tokens) {
    if (token.kind === 'positional') scenes.push(token.value)
    if (token.kind !== 'option') continue
    const { rawName, value } = token
    const option = known.get(token.name)
    if (!option) {
      throw new Error(`"${name}" has no option ${rawName}. ${SEE_HELP}`)
    }
    if (given.has(token.name)) {
      throw new Error(`${rawName} is given twice`)
    }
    const { example } = option
    if (example === undefined && value !== undefined) {
      throw new Error(`${rawName} takes no value`)
    }
    // An option in the place of a value means that the value was forgotten
    if (example !== undefined && (!value || value.startsWith('--'))) {
      throw new Error(`${rawName} needs a value, such as ${rawName} ${example}`)
    }
    given.set(token.name, value ?? '')
  }
  if (scenes.length > 1) {
    throw new Error(
      `Only one scene can be named, not ${scenes.map((scene) => `"${scene}"`).join(' and ')}. A path with spaces needs quote marks.`
    )
  }
  return {
    sceneFile: scenes[0] ?? 'scene.ts',
    has: (option) => given.has(option),
    get: (option) => given.get(option),
    need(option) {
      const value = given.get(option)
      if (value !== undefined) return value
      const example = written(option, options[option])
      throw new Error(`"${name}" needs --${option}, such as ${example}`)
    },
  }
}

/** Reads what comes after "videocontrol". Throws what a person can correct. */
export function readCommand(args: string[]): Command {
  const [name, ...rest] = args
  if (name === undefined || args.includes('--help') || args.includes('-h')) {
    return { name: 'help' }
  }
  if (!isCommand(name)) {
    const names = Object.keys(COMMANDS).join(', ')
    throw new Error(`There is no command "${name}", only ${names}. ${SEE_HELP}`)
  }
  const command = COMMANDS[name]
  return command.read(readWords(name, command, rest))
}
