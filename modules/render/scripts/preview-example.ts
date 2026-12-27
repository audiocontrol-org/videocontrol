/** Serves the preview of the example scene until Ctrl+C. */
import { once } from 'node:events'
import { openPreview } from '@/index'
import { EXAMPLE_SCENE } from './example'

const { url, close } = await openPreview(EXAMPLE_SCENE)
console.log(`Open ${url} in your browser. Ctrl+C ends the preview.`)
await Promise.race([once(process, 'SIGINT'), once(process, 'SIGTERM')])
await close()
console.log('The preview has ended')
