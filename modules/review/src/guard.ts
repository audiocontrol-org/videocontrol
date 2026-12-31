/**
 * Rules for Claude Code in a project that takes comments from people. They hold
 * back an agent that took one for an order. They are no wall: a program that
 * the agent runs can do whatever its user can.
 */
import { mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { git, readIfThere, writeJson } from '@videocontrol/command'
import { readJson, readShape } from '@videocontrol/project'
import { z } from 'zod'

/** Only the director lets somebody see, write or be read. */
const DIRECTORS = ['publish', 'invite', 'share', 'allow-comments']

/** Programs that bring something from the network, or send it there. */
const FETCHING = [
  ...['curl', 'wget', 'npx', 'pnpm dlx', 'pnpm add', 'pnpm install'],
  ...['npm install', 'npm i', 'yarn add', 'pip install', 'brew install'],
]

export const GUARD = {
  deny: [
    ...DIRECTORS.map((name) => `Bash(*videocontrol-review ${name}*)`),
    ...['Read(~/.config/videocontrol/**)', 'Edit(~/.config/videocontrol/**)'],
    ...['Edit(**/agreements/**)', 'Edit(**/review/comments.json)'],
    'Edit(**/.claude/**)',
  ],
  /** Claude Code asks in every mode. */
  ask: [
    ...['Bash(*videocontrol-project record*)'],
    // The addresses of people
    'Bash(*videocontrol-review people*)',
    // What comes from elsewhere, or goes there
    ...FETCHING.map((one) => `Bash(*${one} *)`),
    'WebFetch',
  ],
}

const rules = z.array(z.string()).default([])
const settingsShape = z.looseObject({
  permissions: z.looseObject({ deny: rules, ask: rules }).prefault({}),
})

/** What is missing in a file with settings. Undefined if there is no file. */
async function missingIn(file: string): Promise<string | undefined> {
  const content = await readIfThere(file)
  if (content === undefined) return undefined
  const { permissions } = readShape(
    settingsShape,
    readJson(content, file),
    file
  )
  const missing = (['deny', 'ask'] as const).flatMap((kind) => {
    const without = GUARD[kind].filter(
      (one) => !permissions[kind].includes(one)
    )
    return without.length === 0 ? [] : [`"${kind}": ${JSON.stringify(without)}`]
  })
  return missing.join('\n')
}

/**
 * Claude Code reads the settings of the folder that it was started in, and not
 * those above or below. So they are in both that people start it in.
 */
async function placesFor(folder: string): Promise<readonly string[]> {
  // Nothing if this is the top, and an error if Git does not know the folder
  const up = await git(folder, ['rev-parse', '--show-cdup']).catch(() => '')
  return up === '' ? [folder] : [folder, resolve(folder, up)]
}

/**
 * Sees to it that the rules are there, and returns the folders. A file that
 * exists is the user's own, so it says what to add.
 */
export async function guard(folder: string): Promise<readonly string[]> {
  const places = await placesFor(folder)
  const problems: string[] = []
  for (const place of places) {
    const file = join(place, '.claude', 'settings.json')
    const missing = await missingIn(file)
    if (missing === undefined) {
      await mkdir(dirname(file), { recursive: true })
      await writeJson(file, { permissions: GUARD })
    } else if (missing !== '') {
      problems.push(`${file}\n${missing}`)
    }
  }
  if (problems.length === 0) return places
  throw new Error(
    `Nobody can write yet. Rules that keep an agent from taking a comment for an order are missing. Add them under "permissions", and run this again:\n${problems.join('\n')}`
  )
}
