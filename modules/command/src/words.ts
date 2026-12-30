/** Reads the words of a command line, and writes the help for them. */
import { parseArgs } from 'node:util'

export interface Option {
  /** A value to show. An option without one takes no value. */
  example?: string
  needed?: boolean
}

/** What can be named without an option, such as an animation. */
export interface Named {
  what: string
  example: string
  needed?: boolean
}

/** All there is to know of how a command is written. */
export interface Entry {
  about: readonly string[]
  names?: Named
  options: Readonly<Record<string, Option>>
}

/** What was given to a command, by the names of its options. */
export interface Words {
  named: string | undefined
  /** Throws if nothing is named. */
  needNamed(): string
  has(option: string): boolean
  get(option: string): string | undefined
  /** Throws if the option is not there. */
  need(option: string): string
}

const seeHelp = (program: string): string => `See "${program} --help".`

/** An option as a person writes it, such as "--at 82.6". */
const written = (option: string, { example }: Option): string =>
  example === undefined ? `--${option}` : `--${option} ${example}`

/** The usage of all commands of a program. */
export function helpFor(
  program: string,
  commands: Readonly<Record<string, Entry>>
): string {
  const shown = (text: string, needed = false) => (needed ? text : `[${text}]`)
  return Object.entries(commands)
    .map(([name, { about, names, options }]) => {
      const usage = [
        `  ${program} ${name}`,
        ...(names ? [shown(names.example, names.needed)] : []),
        ...Object.entries(options).map(([option, details]) =>
          shown(written(option, details), details.needed)
        ),
      ].join(' ')
      return [usage, ...about.map((line) => `      ${line}`)].join('\n')
    })
    .join('\n\n')
}

/** Finds the command that is asked for, or nothing if it is help. */
function chooseCommand<Name extends string>(
  program: string,
  commands: Readonly<Record<Name, Entry>>,
  args: readonly string[]
): Name | undefined {
  const [name] = args
  if (name === undefined || args.includes('--help') || args.includes('-h')) {
    return undefined
  }
  const isCommand = (word: string): word is Name =>
    Object.hasOwn(commands, word)
  if (isCommand(name)) return name
  const names = Object.keys(commands).join(', ')
  throw new Error(
    `There is no command "${name}", only ${names}. ${seeHelp(program)}`
  )
}

function checkNamed(
  program: string,
  name: string,
  names: Named | undefined,
  given: readonly string[]
): void {
  if (!names && given.length > 0) {
    throw new Error(
      `"${name}" does not know what to do with "${given[0]}". ${seeHelp(program)}`
    )
  }
  if (names && given.length > 1) {
    throw new Error(
      `Only one ${names.what} can be named, not ${given.map((word) => `"${word}"`).join(' and ')}. A path with spaces needs quote marks.`
    )
  }
}

/** Reads what comes after a command. Throws what a person can correct. */
function readWords(
  program: string,
  name: string,
  { names, options }: Entry,
  args: string[]
): Words {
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
  const named: string[] = []
  const given = new Map<string, string>()
  for (const token of tokens) {
    if (token.kind === 'positional') named.push(token.value)
    if (token.kind !== 'option') continue
    const { rawName, value } = token
    const option = known.get(token.name)
    if (!option) {
      throw new Error(`"${name}" has no option ${rawName}. ${seeHelp(program)}`)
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
  checkNamed(program, name, names, named)
  return {
    named: named[0],
    needNamed() {
      if (named[0] !== undefined) return named[0]
      if (!names) throw new Error(`Nothing can be named for "${name}"`)
      throw new Error(
        `"${name}" needs a ${names.what}, such as ${names.example}`
      )
    },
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

/** A command, and what it makes of its words. */
export interface CommandEntry<Result> extends Entry {
  read(words: Words): Result
}

/**
 * Reads all that comes after the name of a program. Returns nothing if it asks
 * for help, and throws what a person can correct.
 */
export function readCommandLine<Result>(
  program: string,
  commands: Readonly<Record<string, CommandEntry<Result>>>,
  args: string[]
): Result | undefined {
  const name = chooseCommand(program, commands, args)
  if (name === undefined) return undefined
  const command = commands[name]
  return command.read(readWords(program, name, command, args.slice(1)))
}

export interface Help {
  readonly name: 'help'
}

/** Everything that a program can be asked for. */
export type CommandOf<
  Commands extends Readonly<Record<string, CommandEntry<unknown>>>,
> = Help | ReturnType<Commands[keyof Commands]['read']>

/** The help of a program, and how it reads what comes after its name. */
export function programOf<Command>(
  program: string,
  commands: Readonly<Record<string, CommandEntry<Command>>>,
  { about, note }: { about: string; note: string }
): { help: string; read(args: string[]): Command | Help } {
  return {
    help: `${about}\n\n${helpFor(program, commands)}\n\n${note}\n`,
    read: (args) =>
      readCommandLine(program, commands, args) ?? { name: 'help' },
  }
}
