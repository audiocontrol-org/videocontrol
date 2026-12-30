/** Reads the words of a command line. */
import { helpFor, readCommandLine, type Words } from '@videocontrol/command'

const PROGRAM = 'videocontrol'

const ANIMATION = { what: 'animation', example: 'animation.ts' }

const animationOf = ({ named }: Words): string => named ?? ANIMATION.example

/** All there is to know of each command: its help, options and result. */
const COMMANDS = {
  preview: {
    about: [
      'Shows the animation with its sound in your browser, until Ctrl+C.',
      '--no-open only prints the address.',
    ],
    names: ANIMATION,
    options: { 'no-open': {} },
    read: (words: Words) => ({
      name: 'preview' as const,
      animationFile: animationOf(words),
      open: !words.has('no-open'),
    }),
  },
  frame: {
    about: ['Writes the picture that the preview shows at a time in seconds.'],
    names: ANIMATION,
    options: {
      at: { example: '82.6', needed: true },
      out: { example: 'picture.png', needed: true },
    },
    read: (words: Words) => ({
      name: 'frame' as const,
      animationFile: animationOf(words),
      at: words.need('at'),
      out: words.need('out'),
    }),
  },
  render: {
    about: [
      'Writes a video with its sound: all of the animation, or a part of it.',
    ],
    names: ANIMATION,
    options: {
      from: { example: '62' },
      to: { example: '91' },
      out: { example: 'video.mp4', needed: true },
    },
    read: (words: Words) => ({
      name: 'render' as const,
      animationFile: animationOf(words),
      from: words.get('from'),
      to: words.get('to'),
      out: words.need('out'),
    }),
  },
}

export type Command =
  | { name: 'help' }
  | ReturnType<(typeof COMMANDS)[keyof typeof COMMANDS]['read']>

export const HELP = `Shows and renders an animation that is written in code.

${helpFor(PROGRAM, COMMANDS)}

The animation is the file animation.ts in the current folder unless you name another.

Example:
  videocontrol render --from 62 --to 91 --out chorus.mp4
`

/** Reads what comes after "videocontrol". Throws what a person can correct. */
export const readCommand = (args: string[]): Command =>
  readCommandLine<Command>(PROGRAM, COMMANDS, args) ?? { name: 'help' }
