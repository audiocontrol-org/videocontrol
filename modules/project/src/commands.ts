/** The commands of "videocontrol-project". */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { attempt, readIfThere, writeWhole } from '@videocontrol/command'
import { HELP, readCommand, type Command } from '@/args'
import { namedVersions, PRIVATE, problemsOf, type TrackedIn } from '@/check'
import {
  agreementsIn,
  findProject,
  finishChanges,
  open,
  readPlace,
  startPlace,
  videoFolder,
  type Place,
} from '@/disk'
import { reachOf } from '@/examine'
import { findStop, stopId } from '@/map'
import { readNewEntry } from '@/entries'
import { leftOut } from '@/holding'
import { record, targetOf } from '@/record'
import { statusText } from '@/report'
import { compareWithStandard, readStandard } from '@/standard'
import { isKept, keepVideo } from '@/versions'
import { mapIn, readWork, writeFinding, writeWork } from '@/work'
import { whileWriting } from '@/writing'

/** What a command needs from the process that runs it. */
export interface Surroundings {
  /** The folder that paths start from. */
  here: string
  out: { write(text: string): unknown }
  err: { write(text: string): unknown }
  now(): Date
  trackedIn: TrackedIn
}

type Options<Name> = Omit<Extract<Command, { name: Name }>, 'name'>

const VIDEOS = ['*.mp4', '*.mp4.json', '/versions/', '/agreements/.writing']
/** Where people write an entry before they record it. */
const ENTRY = '/entry.json'

/** Has Git leave files out, and keeps what is in the list already. */
async function ignore(folder: string, lines: readonly string[]): Promise<void> {
  const file = join(folder, '.gitignore')
  const before = (await readIfThere(file)) ?? ''
  const there = before.split(/\r?\n/)
  const missing = lines.filter((line) => !there.includes(line))
  if (missing.length === 0) return
  const start = before === '' || before.endsWith('\n') ? before : `${before}\n`
  await writeWhole(file, (unfinished) =>
    writeFile(unfinished, `${start}${missing.join('\n')}\n`)
  )
}

const ASK_OPEN = `Can strangers see this repository, for example on GitHub? What is agreed can hold names, words of a song and private thoughts.
  --open yes  if they can, or if nobody is sure: Git leaves the private files out
  --open no   if they cannot: Git keeps all of it`

async function init(
  { folder: named, many, open: given }: Options<'init'>,
  { here, out, err }: Surroundings
): Promise<void> {
  const folder = resolve(here, named)
  const there = await readPlace(folder)
  if (there) {
    throw new Error(
      there.record.kind === 'project'
        ? `${folder} has a project of several videos already`
        : `${folder} has a video already, at the stage "${there.state.stage}"`
    )
  }
  const project = await findProject(folder)
  if (project && many) {
    throw new Error(`${folder} belongs to the project in ${project.folder}`)
  }
  if (project && given !== undefined && given !== project.record.open) {
    throw new Error(
      `The project in ${project.folder} says --open ${project.record.open ? 'yes' : 'no'}, and that holds for its videos`
    )
  }
  const isOpen = project ? project.record.open : given
  if (isOpen === undefined) throw new Error(ASK_OPEN)

  const { process } = await readStandard()
  await mkdir(agreementsIn(folder), { recursive: true })
  await whileWriting(
    agreementsIn(folder),
    (text) => err.write(text),
    async () => {
      const kind = many ? 'project' : 'video'
      await startPlace(folder, kind, isOpen, project ? [] : process)
      const hidden = PRIVATE.map((name) =>
        name.includes('.') ? `/${name}` : `/${name}/`
      )
      await ignore(folder, [...VIDEOS, ...(isOpen ? [ENTRY, ...hidden] : [])])
    }
  )
  out.write(
    `Started ${many ? 'a project for several videos' : 'a video'} in ${folder}\n`
  )
  if (isOpen) {
    out.write(
      'Git leaves out what is private. So it needs a backup somewhere else, or it is lost with this computer.\n'
    )
  }
}

async function status(
  { folder }: Options<'status'>,
  { here, out }: Surroundings
): Promise<void> {
  const { own, policies } = await open(resolve(here, folder))
  const names = namedVersions(own)
  const kept = await Promise.all(names.map((name) => isKept(own.folder, name)))
  out.write(
    statusText({
      name: basename(own.folder),
      state: own.record.kind === 'video' ? own.state : undefined,
      entries: own.record.entries,
      policies,
      map: await mapIn(own),
      gone: names.filter((_, index) => !kept[index]),
    })
  )
}

async function add(
  { file, folder }: Options<'record'>,
  { here, out, err, now }: Surroundings
): Promise<void> {
  const say = (text: string) => err.write(text)
  const entry = readNewEntry(await readFile(resolve(here, file), 'utf8'), file)
  const opening = () => open(resolve(here, folder))
  const { folder: place } = targetOf(await opening(), entry)
  await whileWriting(agreementsIn(place), say, async () => {
    // Read again, now that nobody else can write
    const opened = await opening()
    for (const name of await finishChanges(targetOf(opened, entry))) {
      say(
        `The last change of ${name} had not reached its file. The file says now what was recorded\n`
      )
    }
    const standard = await readStandard()
    const id = await record(opened, entry, standard, now().toISOString())
    out.write(`Entry ${id} is in the record of ${place}\n`)
  })
}

async function check(
  { folder }: Options<'check'>,
  { here, out, trackedIn }: Surroundings
): Promise<void> {
  const problems = await problemsOf(
    await open(resolve(here, folder)),
    trackedIn
  )
  if (problems.length > 0) throw new Error(problems.join('\n'))
  out.write('Nothing is wrong\n')
}

async function keep(
  { video, folder }: Options<'keep'>,
  { here, out, err, now }: Surroundings
): Promise<void> {
  const place = videoFolder(await open(resolve(here, folder)))
  await whileWriting(
    agreementsIn(place),
    (text) => err.write(text),
    async () => {
      const { version, isNew } = await keepVideo(
        place,
        resolve(here, video),
        now().toISOString()
      )
      out.write(
        isNew
          ? `Kept as version ${version.name}\n`
          : `This video is version ${version.name} already\n`
      )
    }
  )
}

/** Writes something about the work on a video while nobody else can. */
async function writing(
  folder: string,
  { here, err }: Surroundings,
  write: (place: Place) => Promise<void>
): Promise<void> {
  const opening = () => open(resolve(here, folder))
  await whileWriting(
    agreementsIn(videoFolder(await opening())),
    (text) => err.write(text),
    // Read again, now that nobody else can write
    async () => write((await opening()).own)
  )
}

async function work(
  { stop, made, folder }: Options<'work'>,
  surroundings: Surroundings
): Promise<void> {
  await writing(folder, surroundings, (place) =>
    writeWork(place, { stop, made })
  )
  const { out } = surroundings
  out.write(
    `The work is at "${stop}"${made === undefined ? '' : ', and it is made'}
`
  )
}

async function examine(
  { stop, fits, why, folder }: Options<'examine'>,
  surroundings: Surroundings
): Promise<void> {
  await writing(folder, surroundings, (place) =>
    writeFinding(place, { stop, fits, why })
  )
  surroundings.out.write(
    `"${stop}" ${fits ? 'still fits. Only the director locks it again' : 'has to change'}\n`
  )
}

/** Shows how far an opening reaches, before anybody decides. */
async function showReach(
  { stop, folder }: Options<'open'>,
  { here, out }: Surroundings
): Promise<void> {
  const opened = await open(resolve(here, folder))
  const place = videoFolder(opened)
  const { stops } = opened.own.state
  const { locked } = findStop(stops, stop)
  const reach = reachOf(stops, stop, await readWork(place))
  const lines = reach.map(
    (one) => `- ${stopId(one)}${one.locked ? '' : ' (made, not locked yet)'}\n`
  )
  const list = lines.join('')
  if (!locked) {
    out.write(
      `"${stop}" is not locked, so it can be changed.${list && ` Once it is locked, these open and have to be examined:\n${list.trimEnd()}`}\n`
    )
    return
  }
  out.write(
    `${
      list
        ? `With "${stop}" these open and have to be examined:\n${list}`
        : `Nothing else opens with "${stop}".\n`
    }Nothing is open yet. If the director wants to, record an entry "open"\n`
  )
}

const WHAT = {
  new: 'is new',
  different: 'is different',
  gone: 'is no longer recommended',
} as const

async function compare(
  { folder }: Options<'compare'>,
  { here, out }: Surroundings
): Promise<void> {
  const { own, project } = await open(resolve(here, folder))
  const place = project ?? own
  const differences = compareWithStandard(
    place.policies,
    await readStandard(),
    leftOut(place)
  )
  out.write(
    differences.length === 0
      ? 'There is nothing newer in the standard set\n'
      : differences.map(({ name, what }) => `${name} ${WHAT[what]}\n`).join('')
  )
}

const GUIDE = fileURLToPath(new URL('../guide.md', import.meta.url))

/** Ends with the creative ones, whose texts an agent needs to record them. */
async function guide({ out }: Surroundings): Promise<void> {
  const { creative } = await readStandard()
  out.write(
    [
      (await readFile(GUIDE, 'utf8')).trim(),
      '## What you can offer',
      'If somebody chooses one, record a `change` with its text as `after`. Change the text first if they want it different.',
      ...creative.map(({ text }) => `\`\`\`markdown\n${text.trim()}\n\`\`\``),
      '',
    ].join('\n\n')
  )
}

async function runCommand(
  command: Command,
  surroundings: Surroundings
): Promise<void> {
  switch (command.name) {
    case 'help':
      return void surroundings.out.write(HELP)
    case 'init':
      return init(command, surroundings)
    case 'status':
      return status(command, surroundings)
    case 'record':
      return add(command, surroundings)
    case 'check':
      return check(command, surroundings)
    case 'keep':
      return keep(command, surroundings)
    case 'work':
      return work(command, surroundings)
    case 'open':
      return showReach(command, surroundings)
    case 'examine':
      return examine(command, surroundings)
    case 'guide':
      return guide(surroundings)
    case 'compare':
      return compare(command, surroundings)
  }
}

/** Runs what comes after "videocontrol-project". Returns the status to end with. */
export async function run(
  args: string[],
  surroundings: Surroundings
): Promise<number> {
  const work = () => runCommand(readCommand(args), surroundings)
  return attempt(work, surroundings.err)
}
