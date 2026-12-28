/** Writes the sound of the scene, which is generated and not committed. */
import { writeFileSync } from 'node:fs'
import { encodeWav, SAMPLE_RATE } from '@/test/media/wav'
import scene from '@/scene'
import { soundAt } from '@/sound'

const file = new URL(scene.files.sound, import.meta.url)
writeFileSync(
  file,
  encodeWav(scene.seconds, (frame) => soundAt(frame / SAMPLE_RATE))
)
console.log(`Wrote ${file.pathname}`)
