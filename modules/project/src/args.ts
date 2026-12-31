/** Reads the words of a command line. */
import { programOf, type CommandOf, type Words } from '@videocontrol/command'

const PROGRAM = 'videocontrol-project'

const FOLDER = { what: 'folder', example: 'folder' }
const IN = { in: { example: 'folder' } }

const placeOf = (words: Words): string => words.get('in') ?? '.'

/** The folder by itself, or after --in as with the other commands. */
function folderOf(words: Words): string {
  if (words.named !== undefined && words.has('in')) {
    throw new Error('Name the folder only once, by itself or with --in')
  }
  return words.named ?? placeOf(words)
}

function readOpen(words: Words): boolean | undefined {
  const given = words.get('open')
  if (given === undefined || given === 'yes' || given === 'no') {
    return given === undefined ? undefined : given === 'yes'
  }
  throw new Error(`--open is yes or no, not "${given}"`)
}

function readFinding(words: Words): { fits: boolean; why: string } {
  const [fits, changes] = [words.get('fits'), words.get('changes')]
  const why = fits ?? changes
  if (why === undefined || (fits !== undefined && changes !== undefined)) {
    throw new Error(
      'Say what you found: --fits "why it still fits" or --changes "why it has to change"'
    )
  }
  return { fits: fits !== undefined, why }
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
    about: ['Shows the stage, what is locked, and what was agreed.'],
    names: FOLDER,
    options: IN,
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
    options: IN,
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
  open: {
    about: [
      'Shows what would open with a stop of the map. Changes nothing.',
      'An entry "open" does it, once the director wants to.',
    ],
    names: { what: 'stop', example: 'directions/Cut paper', needed: true },
    options: IN,
    read: (words: Words) => ({
      name: 'open' as const,
      stop: words.needNamed(),
      folder: placeOf(words),
    }),
  },
  examine: {
    about: [
      'Writes down whether a stop still fits after a change below it, and why.',
      'Give it --fits or --changes with the reason.',
    ],
    names: { what: 'stop', example: 'renders/Intro', needed: true },
    options: {
      ...IN,
      fits: { example: 'the reason' },
      changes: { example: 'the reason' },
    },
    read: (words: Words) => ({
      name: 'examine' as const,
      stop: words.needNamed(),
      ...readFinding(words),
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
    options: IN,
    read: (words: Words) => ({
      name: 'compare' as const,
      folder: folderOf(words),
    }),
  },
}

export type Command = CommandOf<typeof COMMANDS>

export const COMMAND_NAMES: readonly string[] = Object.keys(COMMANDS)

/** Reads what comes after the name of the program. Throws what a person can correct. */
export const { help: HELP, read: readCommand } = programOf<Command>(
  PROGRAM,
  COMMANDS,
  {
    about:
      'Keeps what people have agreed about a video, and knows at which stage it is.',
    note: `The folder is the current one unless you name another.`,
  }
)
