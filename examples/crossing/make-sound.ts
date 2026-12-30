/** Writes the sound of the animation, which is generated and not committed. */
import { writeFileSync } from 'node:fs'
import { encodeWav, SAMPLE_RATE } from '@/test/media/wav'
import animation from '@/animation'
import { soundAt } from '@/sound'

const file = new URL(animation.files.sound, import.meta.url)
writeFileSync(
  file,
  encodeWav(animation.seconds, (frame) => soundAt(frame / SAMPLE_RATE))
)
console.log(`Wrote ${file.pathname}`)
