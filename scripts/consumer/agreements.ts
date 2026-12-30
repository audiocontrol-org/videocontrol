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

/** Shows the page of a review, and prints what the page would get. */
const SHOW_REVIEW = `
import { openLocally } from '@videocontrol/review'
const { url, close } = await openLocally('.')
const get = async (path) => {
  const response = await fetch(url + path)
  if (!response.ok) throw new Error(path + ': ' + (await response.text()))
  return response
}
for (const path of ['', 'page/page.js', 'page/page.css', 'page/archivo.woff2'])
  await get(path)
console.log(await (await get('review.json')).text())
await close()
`

/** Starts a review in a project with a record and a version. */
async function checkReview(project: string, version: string): Promise<void> {
  await run(project, 'pnpm', [
    ...['exec', 'videocontrol-review', 'init', '--title', 'A video'],
  ])
  const shown = await run(project, 'node', [
    ...['--input-type=module', '--eval', SHOW_REVIEW],
  ])
  for (const part of ['"title":"A video"', `"version":"${version}"`]) {
    if (!shown.includes(part)) {
      throw new Error(`The review does not have ${part}:\n${shown}`)
    }
  }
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
  await checkReview(project, name)
}
