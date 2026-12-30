/** Does what "videocontrol render" does, as far as a version needs it. */
import { writeFileSync } from 'node:fs'
import {
  fingerprintOf,
  renderedPath,
  type Rendered,
} from '@videocontrol/command'

export async function renderTo(
  video: string,
  content: string | Uint8Array,
  pictures = { first: 48, count: 24, frameRate: 24 }
): Promise<void> {
  writeFileSync(video, content)
  const rendered: Rendered = {
    video: await fingerprintOf(video),
    sources: { commit: 'c'.repeat(40), changed: false },
    files: { 'song.wav': 'a'.repeat(64) },
    pictures,
  }
  writeFileSync(renderedPath(video), JSON.stringify(rendered))
}
