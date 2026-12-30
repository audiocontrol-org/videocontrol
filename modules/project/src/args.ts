/** Reads the words of a command line. */
import { helpFor, readCommandLine, type Words } from '@videocontrol/command'

const PROGRAM = 'videocontrol-project'

const FOLDER = { what: 'folder', example: 'folder' }
const IN = { in: { example: 'folder' } }

const folderOf = ({ named }: Words): string => named ?? '.'
const placeOf = (words: Words): string => words.get('in') ?? '.'

function readOpen(words: Words): boolean | undefined {
  const given = words.get('open')
  if (given === undefined || given === 'yes' || given === 'no') {
    return given === undefined ? undefined : given === 'yes'
  }
  throw new Error(`--open is yes or no, not "${given}"`)
}

/** All there is to know of each command: its help, options and result. */
const COMMANDS = {
  init: {
    about: [
      'Starts a video, or with --many a project for several videos.',
      '--open says whether strangers can see the repository.',
    ],
    names: FOLDER,
    options: { many: {}, open: { example: 'no' } },
    read: (words: Words) => ({
      name: 'init' as const,
      folder: folderOf(words),
      many: words.has('many'),
      open: readOpen(words),
    }),
  },
  status: {
    about: ['Shows the stage, what is settled, and what was agreed.'],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'status' as const,
      folder: folderOf(words),
    }),
  },
  record: {
    about: ['Adds what is in the file to the record, if it is possible now.'],
    names: { what: 'file with an entry', example: 'entry.json', needed: true },
    options: IN,
    read: (words: Words) => ({
      name: 'record' as const,
      file: words.needNamed(),
      folder: placeOf(words),
    }),
  },
  check: {
    about: ['Looks for broken files and for changes that were not recorded.'],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'check' as const,
      folder: folderOf(words),
    }),
  },
  keep: {
    about: ['Makes a version of a rendered video, with a copy that stays.'],
    names: { what: 'video', example: 'video.mp4', needed: true },
    options: IN,
    read: (words: Words) => ({
      name: 'keep' as const,
      video: words.needNamed(),
      folder: placeOf(words),
    }),
  },
  work: {
    about: [
      'Says which stop of the map the work is at.',
      '--made names what is there to look at now, from the folder of the video.',
    ],
    names: { what: 'stop', example: 'renders/Intro', needed: true },
    options: { ...IN, made: { example: 'intro.mp4' } },
    read: (words: Words) => ({
      name: 'work' as const,
      stop: words.needNamed(),
      made: words.get('made'),
      folder: placeOf(words),
    }),
  },
  guide: {
    about: ['Prints how an agent keeps to what was agreed.'],
    options: {},
    read: () => ({ name: 'guide' as const }),
  },
  compare: {
    about: ['Shows what is different in the newest standard set.'],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'compare' as const,
      folder: folderOf(words),
    }),
  },
}

export type Command =
  | { name: 'help' }
  | ReturnType<(typeof COMMANDS)[keyof typeof COMMANDS]['read']>

export const COMMAND_NAMES: readonly string[] = Object.keys(COMMANDS)

export const HELP = `Keeps what people have agreed about a video, and knows at which stage it is.

${helpFor(PROGRAM, COMMANDS)}

The folder is the current one unless you name another.
`

/** Reads what comes after "videocontrol-project". */
export const readCommand = (args: string[]): Command =>
  readCommandLine<Command>(PROGRAM, COMMANDS, args) ?? { name: 'help' }
