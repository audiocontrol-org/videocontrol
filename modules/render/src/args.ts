/** Reads the words of a command line. */
import {
  chooseCommand,
  helpFor,
  readWords,
  type Words,
} from '@videocontrol/command'

const PROGRAM = 'videocontrol'

const SCENE = { what: 'scene', example: 'scene.ts' }

const sceneOf = ({ named }: Words): string => named ?? SCENE.example

/** All there is to know of each command: its help, options and result. */
const COMMANDS = {
  preview: {
    about: [
      'Shows the scene with its sound in your browser, until Ctrl+C.',
      '--no-open only prints the address.',
    ],
    names: SCENE,
    options: { 'no-open': {} },
    read: (words: Words) => ({
      name: 'preview' as const,
      sceneFile: sceneOf(words),
      open: !words.has('no-open'),
    }),
  },
  frame: {
    about: ['Writes the picture that the preview shows at a time in seconds.'],
    names: SCENE,
    options: {
      at: { example: '82.6', needed: true },
      out: { example: 'picture.png', needed: true },
    },
    read: (words: Words) => ({
      name: 'frame' as const,
      sceneFile: sceneOf(words),
      at: words.need('at'),
      out: words.need('out'),
    }),
  },
  render: {
    about: [
      'Writes a video with its sound: all of the scene, or a part of it.',
    ],
    names: SCENE,
    options: {
      from: { example: '62' },
      to: { example: '91' },
      out: { example: 'video.mp4', needed: true },
    },
    read: (words: Words) => ({
      name: 'render' as const,
      sceneFile: sceneOf(words),
      from: words.get('from'),
      to: words.get('to'),
      out: words.need('out'),
    }),
  },
}

export type Command =
  | { name: 'help' }
  | ReturnType<(typeof COMMANDS)[keyof typeof COMMANDS]['read']>

export const HELP = `Shows and renders an animated scene that is written in code.

${helpFor(PROGRAM, COMMANDS)}

The scene is the file scene.ts in the current folder unless you name another.

Example:
  videocontrol render --from 62 --to 91 --out chorus.mp4
`

/** Reads what comes after "videocontrol". Throws what a person can correct. */
export function readCommand(args: string[]): Command {
  const name = chooseCommand(PROGRAM, COMMANDS, args)
  if (name === undefined) return { name: 'help' }
  const command = COMMANDS[name]
  return command.read(readWords(PROGRAM, name, command, args.slice(1)))
}
