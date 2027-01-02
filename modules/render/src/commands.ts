/** The three commands: preview, frame and render. */
import {
  attempt,
  fingerprintOf,
  renderedPath,
  showPage,
  writeJson,
  writeWhole,
  type Rendered,
  type Showing,
} from '@videocontrol/command'
import { HELP, readCommand, type Command } from '@/args'
import { openFrames, type FrameSource } from '@/browser'
import { encode, writePicture } from '@/encode'
import { animationFilePath } from '@/files'
import { checkOutput, refuseOwnFiles } from '@/output'
import { openPreview } from '@/preview'
import { keptFolder } from '@/kept'
import { createProgress, type Output } from '@/progress'
import { provenanceOf, warningFor } from '@/provenance'
import { pictureAt, pictureRange } from '@/range'

/** What a command needs from the process that runs it. */
export interface Surroundings extends Showing {
  /** For results: an address, or the path of a finished file. */
  out: Output
  /** For all else, such as progress and errors. */
  err: Output
}

type Options<Name> = Omit<Extract<Command, { name: Name }>, 'name'>

export const preview = async (
  { animationFile, open }: Options<'preview'>,
  surroundings: Surroundings
): Promise<void> =>
  showPage(await openPreview(animationFile), 'preview', open, surroundings)

/** Opens the animation and has one file written from its pictures. */
async function writeFrom<Result>(
  animationFile: string,
  out: string,
  extension: string,
  surroundings: Surroundings,
  write: (source: FrameSource, unfinished: string) => Promise<Result>,
  /** Called when the file is there, with what the writing returned. */
  finish?: (output: string, result: Result) => Promise<void>
): Promise<void> {
  const { stop } = surroundings
  const output = await checkOutput(out, extension)
  const keep = await keptFolder(animationFile)
  const source = await openFrames(animationFile, { stop, keep })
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
  { animationFile, at, out }: Options<'frame'>,
  surroundings: Surroundings
): Promise<void> =>
  writeFrom(animationFile, out, '.png', surroundings, (source, output) => {
    const picture = pictureAt(source.animation, at)
    return writePicture({ source, picture, output, stop: surroundings.stop })
  })

/** Says beside a video what it was made from. */
const writeRendered = (output: string, rendered: Rendered): Promise<void> =>
  // Not to be stopped any more: the video is there, and this belongs to it
  writeJson(renderedPath(output), rendered)

export async function render(
  { animationFile, from, to, out }: Options<'render'>,
  surroundings: Surroundings
): Promise<void> {
  const { err, stop } = surroundings

  async function write(source: FrameSource, output: string): Promise<Rendered> {
    const { animation, renderer } = source
    const range = pictureRange(animation, from, to)
    const provenance = await provenanceOf(
      source.animationFile,
      animation.files,
      source.ownFiles()
    )
    err.write(warningFor(provenance.sources) ?? '')
    err.write(`Drawing ${range.count} pictures with ${renderer}\n`)
    const progress = createProgress(err, range.count, () => performance.now())
    try {
      await encode({
        ...range,
        source,
        soundFile: animationFilePath(
          source.animationFile,
          animation.files.sound
        ),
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
      pictures: { ...range, frameRate: animation.frameRate },
    }
  }

  await writeFrom(
    animationFile,
    out,
    '.mp4',
    surroundings,
    write,
    writeRendered
  )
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
  const { err, stop } = surroundings
  return attempt(() => runCommand(readCommand(args), surroundings), err, stop)
}
