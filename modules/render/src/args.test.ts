import { describe, expect, it } from 'vitest'
import { HELP, readCommand } from '@/args'

const read = (line: string) => readCommand(line.split(' '))

describe('readCommand', () => {
  it('reads each command, with animation.ts unless an animation is named', () => {
    expect(read('preview')).toEqual({
      name: 'preview',
      animationFile: 'animation.ts',
      open: true,
    })
    expect(read('preview a.ts --no-open')).toEqual({
      name: 'preview',
      animationFile: 'a.ts',
      open: false,
    })
    expect(read('frame --at 82.6 --out p.png b.ts')).toEqual({
      name: 'frame',
      animationFile: 'b.ts',
      at: '82.6',
      out: 'p.png',
    })
    expect(read('render --to=91 --out v.mp4')).toEqual({
      name: 'render',
      animationFile: 'animation.ts',
      from: undefined,
      to: '91',
      out: 'v.mp4',
    })
  })

  it('keeps spaces, other letters and a time below 0 as they are', () => {
    expect(
      readCommand(['render', 'mein Stück/ü.ts', '--from', '-1', '--out', 'a b'])
    ).toMatchObject({
      animationFile: 'mein Stück/ü.ts',
      from: '-1',
      out: 'a b',
    })
  })

  it.each(['--help', '-h', 'render --help', 'frame --at -h'])(
    'gives help for "%s"',
    (line) => {
      expect(read(line)).toEqual({ name: 'help' })
    }
  )

  it('shows in the help which options can be left out', () => {
    const usage = HELP.split('\n').filter((line) => /^ {2}video/.test(line))
    expect(usage).toEqual([
      '  videocontrol preview [animation.ts] [--no-open]',
      '  videocontrol frame [animation.ts] --at 82.6 --out picture.png',
      '  videocontrol render [animation.ts] [--from 62] [--to 91] --out video.mp4',
      '  videocontrol render --from 62 --to 91 --out chorus.mp4',
    ])
  })

  it('gives help without a command', () => {
    expect(readCommand([])).toEqual({ name: 'help' })
  })

  it.each([
    ['rendr', 'no command "rendr", only preview, frame, render. See'],
    ['toString', 'no command "toString"'],
    ['--out a.mp4', 'no command "--out"'],
    ['render --form 1 --out a.mp4', '"render" has no option --form. See'],
    ['preview --at 1', '"preview" has no option --at'],
    ['preview -x', '"preview" has no option -x'],
    ['render', '"render" needs --out, such as --out video.mp4'],
    ['frame --out a.png', '"frame" needs --at, such as --at 82.6'],
    ['frame --at', '--at needs a value, such as --at 82.6'],
    ['frame --at --out a.png', '--at needs a value'],
    ['frame --at= --out a.png', '--at needs a value'],
    ['preview --no-open=1', '--no-open takes no value'],
    ['frame --at 1 --at 2 --out a.png', '--at is given twice'],
    ['render my animation.ts --out a.mp4', 'not "my" and "animation.ts"'],
  ])('refuses "%s"', (line, message) => {
    expect(() => read(line)).toThrow(message)
  })
})
