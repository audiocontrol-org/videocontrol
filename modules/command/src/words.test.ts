import { describe, expect, it } from 'vitest'
import { helpFor, readCommandLine, type Words } from './words'

const read = (words: Words) => words
const COMMANDS = {
  sail: {
    about: ['Sails across the lake.'],
    names: { what: 'lake', example: 'lake.json' },
    options: { fast: {}, to: { example: 'north', needed: true } },
    read,
  },
  load: {
    about: ['Takes something on board.', 'Only one thing at a time.'],
    names: { what: 'load', example: 'oars.json', needed: true },
    options: {},
    read,
  },
  rest: { about: ['Waits.'], options: {}, read },
}

const run = (args: string[]) => readCommandLine('boat', COMMANDS, args)

function words(name: keyof typeof COMMANDS, line: string): Words {
  const found = run([name, ...(line === '' ? [] : line.split(' '))])
  if (!found) throw new Error(`"${line}" asks for help`)
  return found
}

describe('the words of a command', () => {
  it('reads what is named and the options', () => {
    const read = words('sail', 'pond.json --fast --to south')
    expect(read.named).toBe('pond.json')
    expect(read.has('fast')).toBe(true)
    expect(read.get('to')).toBe('south')
    expect(read.need('to')).toBe('south')
  })

  it('knows when nothing is named', () => {
    expect(words('sail', '--to south').named).toBeUndefined()
  })

  it.each([
    ['--quick', '"sail" has no option --quick. See "boat --help".'],
    ['--to a --to b', '--to is given twice'],
    ['--fast=1', '--fast takes no value'],
    ['--to', '--to needs a value, such as --to north'],
    ['a b', 'Only one lake can be named, not "a" and "b"'],
  ])('refuses "%s"', (line, message) => {
    expect(() => words('sail', line)).toThrow(message)
  })

  it('says what is needed and missing', () => {
    expect(() => words('sail', '').need('to')).toThrow(
      '"sail" needs --to, such as --to north'
    )
    expect(() => words('load', '').needNamed()).toThrow(
      '"load" needs a load, such as oars.json'
    )
    expect(words('load', 'mast.json').needNamed()).toBe('mast.json')
  })

  it('refuses a name where nothing can be named', () => {
    expect(() => words('rest', 'a')).toThrow(
      '"rest" does not know what to do with "a". See "boat --help".'
    )
  })
})

describe('the name of a command', () => {
  it.each([[[]], [['--help']], [['sail', '-h']]])('gives help for %j', (args) =>
    expect(run(args)).toBeUndefined()
  )

  it.each(['swim', 'toString'])('refuses "%s"', (name) => {
    expect(() => run([name])).toThrow(
      `There is no command "${name}", only sail, load, rest. See "boat --help".`
    )
  })
})

describe('helpFor', () => {
  it('shows what can be left out', () => {
    expect(helpFor('boat', COMMANDS)).toBe(
      [
        '  boat sail [lake.json] [--fast] --to north',
        '      Sails across the lake.',
        '',
        '  boat load oars.json',
        '      Takes something on board.',
        '      Only one thing at a time.',
        '',
        '  boat rest',
        '      Waits.',
      ].join('\n')
    )
  })
})
