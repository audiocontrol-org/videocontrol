import type { TimerRequest } from './frameRequester'

// Browsers slow down the timers of hidden pages, but not those of workers
onmessage = ({ data }: MessageEvent<TimerRequest>) => {
  setTimeout(() => postMessage(data.id), data.delay)
}
