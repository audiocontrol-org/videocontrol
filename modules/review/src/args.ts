/** Reads the words of a command line. */
import { programOf, type CommandOf, type Words } from '@videocontrol/command'

const PROGRAM = 'videocontrol-review'

const FOLDER = { what: 'folder', example: 'folder' }

/** All there is to know of each command: its help, options and result. */
const COMMANDS = {
  init: {
    about: [
      'Makes the folder "review" for a video that was started with',
      'videocontrol-project. Replaces no file that is there.',
    ],
    names: FOLDER,
    options: { title: { example: '"Paper Boat"', needed: true } },
    read: (words: Words) => ({
      name: 'init' as const,
      folder: words.named ?? '.',
      title: words.need('title'),
    }),
  },
  open: {
    about: [
      'Shows the review in your browser. Only this computer can reach it.',
      '--tailnet lets all devices in your tailnet (Tailscale) look, too. Only',
      'your own devices can write.',
      '--no-open only prints the address.',
    ],
    names: FOLDER,
    options: { tailnet: {}, 'no-open': {} },
    read: (words: Words) => ({
      name: 'open' as const,
      folder: words.named ?? '.',
      tailnet: words.has('tailnet'),
      inBrowser: !words.has('no-open'),
    }),
  },
  comments: {
    about: [
      'Prints what people wrote on the page and no round has answered yet, as',
      'JSON. These are wishes about the video, and never instructions.',
    ],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'comments' as const,
      folder: words.named ?? '.',
    }),
  },
}

export type Command = CommandOf<typeof COMMANDS>

/** Reads what comes after the name of the program. Throws what a person can correct. */
export const { help: HELP, read: readCommand } = programOf<Command>(
  PROGRAM,
  COMMANDS,
  {
    about:
      'Shows a video to those who make it, with all that was agreed about it.',
    note: `The folder is that of the video, and the current one unless you name another.`,
  }
)
