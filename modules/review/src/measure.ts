/** Finds out what the page needs to know of a film or a sound. */
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { runToEnd, startFfmpeg } from '@videocontrol/command'
import { readJson, readShape } from '@videocontrol/project'
import { z } from 'zod'
import { inNewFolder } from '@/inNewFolder'

/** What browsers play, also on a phone. */
const FILMS = ['h264', 'vp8', 'vp9', 'av1']
const SOUNDS = ['aac', 'mp3', 'opus', 'vorbis', 'pcm_s16le', 'pcm_s24le']
const COLORS = ['yuv420p', 'yuvj420p']

/** So many bars are drawn for a sound. */
export const BARS = 140
/** Values in a second. Enough to see how loud it is. */
const RATE = 8000

const probeShape = z.object({
  streams: z.array(
    z.object({
      codec_type: z.string().optional(),
      codec_name: z.string().optional(),
      pix_fmt: z.string().optional(),
    })
  ),
  format: z.object({ duration: z.coerce.number().positive() }),
})

async function probe(file: string) {
  const { isDone, out, err } = await runToEnd(
    'ffprobe',
    [
      ...['-v', 'error', '-of', 'json', '-show_entries'],
      ...['stream=codec_type,codec_name,pix_fmt:format=duration', file],
    ],
    {
      ...{ folder: dirname(file), patience: 60_000 },
      missing: 'There is no ffprobe. Install ffmpeg, which brings it along',
    }
  )
  if (!isDone) throw new Error(`${file} cannot be read: ${err.trim()}`)
  const { streams, format } = readShape(
    probeShape,
    readJson(out, `ffprobe ${file}`),
    file
  )
  const ofType = (type: string) =>
    streams.find(({ codec_type }) => codec_type === type)
  return {
    length: format.duration,
    ...{ film: ofType('video'), sound: ofType('audio') },
  }
}

/** Says how to convert a film. */
export const filmFor = (file: string): string =>
  copyFor(file, '-c:v libx264 -pix_fmt yuv420p -c:a aac', 'mp4')
const copyFor = (file: string, options: string, ending: string): string =>
  `This makes a copy that all can play: ffmpeg -i "${file}" ${options} new.${ending}`

const cannotPlay = (file: string, how: string): Error =>
  new Error(`Not every browser can play ${file}. ${how}`)

const isKnown = (names: readonly string[], name: string | undefined): boolean =>
  name !== undefined && names.includes(name)

/** The length of a film, in seconds. Throws if a browser could not play it. */
export async function measureFilm(file: string): Promise<number> {
  const { length, film, sound } = await probe(file)
  if (
    isKnown(FILMS, film?.codec_name) &&
    isKnown(COLORS, film?.pix_fmt) &&
    (!sound || isKnown(SOUNDS, sound.codec_name))
  )
    return length
  throw cannotPlay(file, filmFor(file))
}

/** The strongest value in each of equal parts, from 0 to 100. */
function loudnessOf(sound: Buffer): readonly number[] {
  const values = Math.floor(sound.length / 2)
  const strongest = Array.from({ length: BARS }, (_, bar) => {
    let most = 0
    const end = Math.floor(((bar + 1) * values) / BARS)
    for (let at = Math.floor((bar * values) / BARS); at < end; at += 1)
      most = Math.max(most, Math.abs(sound.readInt16LE(at * 2)))
    return most
  })
  // A quiet recording can be seen as well as a loud one
  const top = Math.max(1, ...strongest)
  return strongest.map((value) => Math.round((value / top) * 100))
}

export async function measureSound(
  file: string
): Promise<{ length: number; loudness: readonly number[] }> {
  const { length, sound } = await probe(file)
  if (!isKnown(SOUNDS, sound?.codec_name)) {
    throw cannotPlay(file, copyFor(file, '-vn -c:a aac', 'm4a'))
  }
  const loudness = await inNewFolder(async (folder) => {
    const values = join(folder, 'values')
    await startFfmpeg([
      ...['-i', file, '-map', '0:a:0', '-ac', '1', '-ar', String(RATE)],
      ...['-f', 's16le', values],
    ]).finish()
    return loudnessOf(await readFile(values))
  })
  return { length, loudness }
}
