/** The three commands: preview, frame and render. */
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import {
  fingerprintOf,
  renderedPath,
  writeWhole,
  type Rendered,
} from '@videocontrol/command'
import { errorMessage } from '@videocontrol/video-core'
import { HELP, readCommand, type Command } from '@/args'
import { openFrames, type FrameSource } from '@/browser'
import { encode, writePicture } from '@/encode'
import { sceneFilePath } from '@/files'
import { checkOutput, refuseOwnFiles } from '@/output'
import { openPreview } from '@/preview'
import { createProgress, type Output } from '@/progress'
import { provenanceOf, warningFor } from '@/provenance'
import { pictureAt, pictureRange } from '@/range'

/** What a command needs from the process that runs it. */
export interface Surroundings {
  /** For results: an address, or the path of a finished file. */
  out: Output
  /** For all else, such as progress and errors. */
  err: Output
  /** Ends the command, which then cleans up. */
  stop: AbortSignal
  openInBrowser(url: string): Promise<void>
}

type Options<Name> = Omit<Extract<Command, { name: Name }>, 'name'>

/** Ends without an error when it is stopped: it has no other end. */
export async function preview(
  { sceneFile, open }: Options<'preview'>,
  { out, err, stop, openInBrowser }: Surroundings
): Promise<void> {
  const { url, close } = await openPreview(sceneFile)
  try {
    if (stop.aborted) return
    out.write(`${url}\n`)
    err.write('This is the address of the preview. Ctrl+C ends it.\n')
    if (open) {
      // The preview works without it, so it goes on
      openInBrowser(url).catch((error: unknown) =>
        err.write(
          `Your browser could not be opened (${errorMessage(error)}). Open the address yourself.\n`
        )
      )
    }
    await once(stop, 'abort')
  } finally {
    await close()
  }
}

/** Opens the scene and has one file written from its pictures. */
async function writeFrom<Result>(
  sceneFile: string,
  out: string,
  extension: string,
  surroundings: Surroundings,
  write: (source: FrameSource, unfinished: string) => Promise<Result>,
  /** Called when the file is there, with what the writing returned. */
  finish?: (output: string, result: Result) => Promise<void>
): Promise<void> {
  const { stop } = surroundings
  const output = await checkOutput(out, extension)
  const source = await openFrames(sceneFile, { stop })
  try {
    await refuseOwnFiles(output, source.ownFiles())
    const result = await writeWhole(
      output,
      (unfinished) => write(source, unfinished),
      stop
    )
    await finish?.(output, result)
  } finally {
    await source.close()
  }
  surroundings.out.write(`${output}\n`)
}

export const frame = (
  { sceneFile, at, out }: Options<'frame'>,
  surroundings: Surroundings
): Promise<void> =>
  writeFrom(sceneFile, out, '.png', surroundings, (source, output) => {
    const picture = pictureAt(source.scene, at)
    return writePicture({ source, picture, output, stop: surroundings.stop })
  })

/** Says beside a video what it was made from. */
const writeRendered = (output: string, rendered: Rendered): Promise<void> =>
  // Not to be stopped any more: the video is there, and this belongs to it
  writeWhole(renderedPath(output), (unfinished) =>
    writeFile(unfinished, `${JSON.stringify(rendered, undefined, 2)}\n`)
  )

export async function render(
  { sceneFile, from, to, out }: Options<'render'>,
  surroundings: Surroundings
): Promise<void> {
  const { err, stop } = surroundings

  async function write(source: FrameSource, output: string): Promise<Rendered> {
    const { scene, renderer } = source
    const range = pictureRange(scene, from, to)
    const provenance = await provenanceOf(
      source.sceneFile,
      scene.files,
      source.ownFiles()
    )
    err.write(warningFor(provenance.sources) ?? '')
    err.write(`Drawing ${range.count} pictures with ${renderer}\n`)
    const progress = createProgress(err, range.count, () => performance.now())
    try {
      await encode({
        ...range,
        source,
        soundFile: sceneFilePath(source.sceneFile, scene.files.sound),
        output,
        onPicture: progress.show,
        stop,
      })
    } finally {
      progress.end()
    }
    return {
      video: await fingerprintOf(output),
      ...provenance,
      pictures: { ...range, frameRate: scene.frameRate },
    }
  }

  await writeFrom(sceneFile, out, '.mp4', surroundings, write, writeRendered)
}

async function runCommand(
  command: Command,
  surroundings: Surroundings
): Promise<void> {
  switch (command.name) {
    case 'help':
      return void surroundings.out.write(HELP)
    case 'preview':
      return preview(command, surroundings)
    case 'frame':
      return frame(command, surroundings)
    case 'render':
      return render(command, surroundings)
  }
}

/**
 * Runs what comes after "videocontrol". Returns the status to end with, which
 * is 0 unless the command failed or was stopped before it was done.
 */
export async function run(
  args: string[],
  surroundings: Surroundings
): Promise<number> {
  try {
    await runCommand(readCommand(args), surroundings)
    return 0
  } catch (error) {
    // Whatever was interrupted fails, and the user knows why
    if (!surroundings.stop.aborted) {
      surroundings.err.write(`Error: ${errorMessage(error)}\n`)
    }
    return 1
  }
}
