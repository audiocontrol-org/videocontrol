/** Reads the words of a command line. */
import { programOf, type CommandOf, type Words } from '@videocontrol/command'

const PROGRAM = 'videocontrol-review'

const FOLDER = { what: 'folder', example: 'folder' }

function fileOrText(words: Words): { file: string } | { text: string } {
  const [file, text] = [words.get('file'), words.get('text')]
  if (file !== undefined && text === undefined) return { file }
  if (text !== undefined && file === undefined) return { text }
  throw new Error('"scrap" needs either --file or --text')
}

function timeIn(words: Words, option: string): number | undefined {
  const given = words.get(option)
  if (given === undefined) return undefined
  const time = Number(given)
  if (time >= 0 && Number.isFinite(time)) return time
  throw new Error(`--${option} needs a time in seconds, not "${given}"`)
}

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
      'Shows the review in your browser. Only this computer can reach it. The',
      'menu leads to all other videos that lie beside this one. With the folder',
      'that they are in, it begins with a list of them.',
      '--tailnet lets all devices in your tailnet (Tailscale) look at all of',
      'them, too. Only your own devices can write.',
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
      'If the review is online, it fetches what is new there first: comments',
      'that were screened with the command "claude", and what the director has',
      'decided on the page.',
    ],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'comments' as const,
      folder: words.named ?? '.',
    }),
  },
  scrap: {
    about: [
      'Puts something into the scrapbook that is not part of the video: a film,',
      'a picture, a sound or a note. Nothing in there counts as decided, and',
      'everybody who is invited sees it, online after the next "publish". With',
      '--keep only the director does, until they share it on the page. A film',
      'has a picture from its middle, or from --still.',
    ],
    names: FOLDER,
    options: {
      group: { example: '"Four looks"', needed: true },
      name: { example: '"Charcoal"', needed: true },
      file: { example: 'charcoal.mp4' },
      text: { example: '"Two boats?"' },
      note: { example: '"Too dark at the end"' },
      alt: { example: '"A boat on dark water"' },
      still: { example: '12.5' },
      keep: {},
    },
    read: (words: Words) => ({
      name: 'scrap' as const,
      keep: words.has('keep'),
      folder: words.named ?? '.',
      group: words.need('group'),
      title: words.need('name'),
      is: fileOrText(words),
      note: words.get('note'),
      alt: words.get('alt'),
      still: timeIn(words, 'still'),
    }),
  },
  'pass-on': {
    about: [
      'Takes what somebody said elsewhere, from a file with nothing but their',
      'words. It is screened like a comment on the page, and is about the video.',
    ],
    names: FOLDER,
    options: {
      name: { example: '"Sam"', needed: true },
      file: { example: 'words.txt', needed: true },
    },
    read: (words: Words) => ({
      name: 'pass-on' as const,
      folder: words.named ?? '.',
      person: words.need('name'),
      file: words.need('file'),
    }),
  },
  publish: {
    about: [
      'Puts the review online, where "online" in review/review.json says. Several',
      'videos can share a place, each at an address of its own. Only',
      'those who are invited can see it, after they have logged in. It tries to',
      'get in without an invitation first, and shows nothing if that works.',
    ],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'publish' as const,
      folder: words.named ?? '.',
    }),
  },
  withdraw: {
    about: [
      'Takes the video offline at once, and deletes it there. What people wrote',
      'is kept, and who is invited stays so. --everything does it for all videos',
      'at the same place.',
    ],
    names: FOLDER,
    options: { everything: {} },
    read: (words: Words) => ({
      name: 'withdraw' as const,
      folder: words.named ?? '.',
      everything: words.has('everything'),
    }),
  },
  invite: {
    about: [
      'Lets somebody see the video online. They log in with the account that has',
      'this address. Nothing is sent to them. --me is for whoever directs.',
    ],
    names: FOLDER,
    options: {
      email: { example: 'sam@example.com', needed: true },
      name: { example: '"Sam"', needed: true },
      me: {},
    },
    read: (words: Words) => ({
      name: 'invite' as const,
      folder: words.named ?? '.',
      email: words.need('email'),
      person: words.need('name'),
      isDirector: words.has('me'),
    }),
  },
  people: {
    about: ['Lists who is invited, and who has logged in.'],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'people' as const,
      folder: words.named ?? '.',
    }),
  },
  remove: {
    about: ['Shuts somebody out at once.'],
    names: FOLDER,
    options: { email: { example: 'sam@example.com', needed: true } },
    read: (words: Words) => ({
      name: 'remove' as const,
      folder: words.named ?? '.',
      email: words.need('email'),
    }),
  },
  'allow-comments': {
    about: [
      'Lets those who are invited write on the page, and decide there if they',
      'direct. Nobody can before this. The next "publish" does not change it,',
      'but taking the video offline ends it, and so does a check that fails.',
    ],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'allow-comments' as const,
      folder: words.named ?? '.',
      on: true,
    }),
  },
  'stop-comments': {
    about: [
      'Stops all writing at once. What was written is kept, and looking goes on.',
    ],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'stop-comments' as const,
      folder: words.named ?? '.',
      on: false,
    }),
  },
  share: {
    about: [
      'Makes a link for friends, who need no login. It opens this version of the',
      'video and nothing of the review. Whoever has it can watch, and can keep a',
      'copy. "publish" does not change what it opens.',
    ],
    names: FOLDER,
    options: { version: { example: '4944850bc923', needed: true } },
    read: (words: Words) => ({
      name: 'share' as const,
      folder: words.named ?? '.',
      version: words.need('version'),
    }),
  },
  unshare: {
    about: ['Ends the link for friends at once.'],
    names: FOLDER,
    options: {},
    read: (words: Words) => ({
      name: 'unshare' as const,
      folder: words.named ?? '.',
    }),
  },
  'test-driver': {
    about: [
      'Tries everything that a stranger could try, at a site that nobody uses.',
      'It leaves nothing there but a closed door.',
    ],
    names: FOLDER,
    options: { site: { example: 'my-site-for-tests', needed: true } },
    read: (words: Words) => ({
      name: 'test-driver' as const,
      folder: words.named ?? '.',
      site: words.need('site'),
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
