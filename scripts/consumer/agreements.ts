/** Uses the command "videocontrol-project" as in a video's own repository. */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { run, runInVain } from '@/scripts/consumer/run'

const NEW_STAGE = {
  type: 'stage',
  heard: 'chat',
  words: 'Go on.',
  why: null,
}

/** Starts a record in a project, and keeps a video that was rendered there. */
export async function checkAgreements(
  project: string,
  video: string
): Promise<void> {
  const command = (...args: string[]) => [
    'exec',
    'videocontrol-project',
    ...args,
  ]
  const ask = (...args: string[]) => run(project, 'pnpm', command(...args))
  const enter = (stage: string) =>
    writeFile(
      join(project, 'entry.json'),
      JSON.stringify({ ...NEW_STAGE, stage })
    )
  const expectIn = (text: string, part: string) => {
    if (!text.includes(part)) {
      throw new Error(`videocontrol-project does not say "${part}":\n${text}`)
    }
  }

  await ask('init', '--open', 'no')
  await enter('direction')
  expectIn(
    await runInVain(project, 'pnpm', command('record', 'entry.json'), {}),
    'Next is "discovery"'
  )
  await enter('discovery')
  await ask('record', 'entry.json')
  expectIn(await ask('status'), 'Stage: discovery')

  const said = await ask('keep', video)
  const [name] = /[0-9a-f]{12}/.exec(said) ?? []
  if (name === undefined) throw new Error(`It names no version: ${said}`)
  const kept = await readFile(join(project, 'versions', `${name}.mp4`))
  if (!kept.equals(await readFile(join(project, video)))) {
    throw new Error(`The version ${name} is not the video that was kept`)
  }
  expectIn(await ask('check'), 'Nothing is wrong')
  expectIn(await ask('guide'), 'How to keep to what was agreed')
}
