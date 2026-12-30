/** Adds an entry to a record, if it is possible now. */
import type { NewEntry, WrittenEntry } from './entries'
import {
  addEntry,
  knownText,
  videoFolder,
  type Opened,
  type Place,
} from './disk'
import { checkUntouched, fitsOf } from './examine'
import { judge } from './guards'
import { elementId } from './map'
import { checkOrder, checkPlace } from './order'
import { fingerprint, readPolicy, type Policy } from './policy'
import { readStandard } from './standard'
import { keptVideo, versionsIn } from './versions'
import { readWork } from './work'

function agreedOn(policies: readonly Policy[], name: string): Policy {
  const policy = policies.find((one) => one.name === name)
  if (policy) return policy
  throw new Error(
    `Nobody agreed on "${name}" here. "videocontrol-project status" shows what was agreed`
  )
}

/** Fills in the change, after checking that there is something to change. */
async function fillChange(
  target: Place,
  { own, project }: Opened,
  entry: Extract<WrittenEntry, { type: 'change' }>
): Promise<NewEntry> {
  const { agreement: name, after } = entry
  if (after !== null) readPolicy(after, `${name}.md`)
  const before = knownText(target, name, await readStandard())
  const now = target.texts.get(name) ?? null
  if (target.byHand.has(name) && now !== after) {
    throw new Error(
      `${name}.md was changed by hand, and this entry says something else. Give it the text that the file has now, or null if the file is gone`
    )
  }
  const leavesOut =
    target === own &&
    project !== own &&
    after === null &&
    project?.texts.has(name) === true
  if (before === after && !leavesOut) {
    throw new Error(
      after === null
        ? `Nobody agreed on "${name}" here, so it cannot be left out`
        : `This changes nothing: "${name}" says the same already`
    )
  }
  return { ...entry, before }
}

/** Adds what the tool knows better than the person who writes the entry. */
async function fill(
  entry: WrittenEntry,
  target: Place,
  opened: Opened
): Promise<NewEntry> {
  switch (entry.type) {
    case 'answer': {
      const { questions } = agreedOn(opened.policies, entry.agreement)
      const question = questions.find(({ id }) => id === entry.question)
      if (question) return { ...entry, asked: question.ask }
      const ids = questions.map(({ id }) => `"${id}"`).join(', ') || 'none'
      throw new Error(
        `"${entry.agreement}" has no question "${entry.question}". Its questions: ${ids}`
      )
    }
    case 'exception': {
      const policy = agreedOn(opened.policies, entry.agreement)
      return { ...entry, agreed: fingerprint(policy) }
    }
    case 'change':
      return fillChange(target, opened, entry)
    default:
      return entry
  }
}

/** Has the lock of what was opened say why it still fits. */
async function examined(
  { folder, state }: Place,
  entry: NewEntry
): Promise<NewEntry> {
  if (entry.type !== 'lock' && entry.type !== 'decision') return entry
  const work = await readWork(folder)
  if (entry.unchanged) {
    const ids = entry.type === 'lock' ? entry.locks : [elementId(entry.element)]
    checkUntouched(state.stops, ids, work)
    return entry
  }
  if (entry.type === 'decision') return entry
  const fits = fitsOf(state.stops, entry.locks, work)
  return Object.keys(fits).length === 0 ? entry : { ...entry, fits }
}

/** Throws if the entry names a version that is not there, or not as it was. */
async function checkVersion(folder: string, entry: NewEntry): Promise<void> {
  if (entry.type === 'approve') await keptVideo(folder, entry.version)
  if (entry.type === 'lock' && entry.version !== null) {
    await keptVideo(folder, entry.version)
  }
  if (entry.type === 'response' && 'version' in entry.to) {
    const { version } = entry.to
    const versions = await versionsIn(folder)
    if (!versions.some(({ name }) => name === version)) {
      throw new Error(`There is no version ${version} that this can answer`)
    }
  }
}

/** The record that an entry goes into. */
export function targetOf({ own, project }: Opened, entry: WrittenEntry): Place {
  if (entry.type !== 'change' || entry.in === 'video') return own
  if (project) return project
  throw new Error(
    'This video belongs to no project of several videos. Say "in": "video"'
  )
}

/**
 * The entry with all that the tool fills in. Throws if the state or what was
 * agreed does not allow it. Whether its version is there is not checked.
 */
export async function accepted(
  opened: Opened,
  entry: WrittenEntry
): Promise<{ target: Place; filled: NewEntry; uses: number[] }> {
  const target = targetOf(opened, entry)
  const filled = await examined(target, await fill(entry, target, opened))
  checkPlace(target.record.kind, filled)
  checkOrder(target.state, filled)
  const { refusals, uses } = judge(target.state, opened.policies, filled)
  if (refusals.length > 0) {
    throw new Error(
      refusals
        .map(
          ({ policy, reason }) =>
            `${reason} We agreed on this in "${policy.name}". If this case is meant to be different, record an exception first`
        )
        .join('\n')
    )
  }
  return { target, filled, uses }
}

/** Adds the entry and returns its number. Writes nothing if it is refused. */
export async function record(
  opened: Opened,
  entry: WrittenEntry,
  at: string
): Promise<number> {
  const { target, filled, uses } = await accepted(opened, entry)
  if (target.record.kind === 'video') {
    await checkVersion(videoFolder(opened), filled)
  }
  const id = target.record.entries.length + 1
  const using = uses.length > 0 ? { uses } : {}
  await addEntry(target, { ...filled, ...using, id, at })
  return id
}
