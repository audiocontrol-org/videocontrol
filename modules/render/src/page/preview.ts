/** The preview: shows a scene in time with its sound. */
import { errorMessage } from '@videocontrol/video-core'
import { frameDueAt } from '@/page/clock'
import { explain, listenForChanges, sendFiles } from '@/page/connection'
import { createControls } from '@/page/controls'
import { createFinishedCheck, nextPaint } from '@/page/finished'
import { createFollower, type Follower } from '@/page/follower'
import { createHost } from '@/page/host'
import type { Command } from '@/page/keys'
import { loadScene } from '@/page/loadScene'
import { createPlayer } from '@/page/player'
import { createRate } from '@/page/rate'
import { readView, saveView } from '@/page/saved'
import { createTransport, type Start, type Transport } from '@/page/transport'

/** What the user wants to see. The page is loaded again with it. */
let view = readView()
let opened: { transport: Transport; follower: Follower } | undefined
let failed = false
let ticking = false

const rate = createRate()
const controls = createControls({
  command,
  seek,
  resize(scale) {
    // What draws a scene can be made only once in a page
    view = { ...view, scale }
    location.reload()
  },
  exact(on) {
    view = { ...view, exact: on }
    controls.showView(view.scale, on)
  },
})

/** Shows an error in the place of the picture. Nothing is drawn after it. */
function fail(error: unknown): void {
  if (failed) return
  keepTime()
  failed = true
  opened?.transport.pause()
  controls.showPlaying(false)
  controls.showRate(undefined)
  explain(error)
    // Without the server, there is still what the browser says
    .catch(() => ({ message: errorMessage(error) }))
    .then(controls.showError)
}

function keepTime(): void {
  if (!opened || failed) return
  const { transport } = opened
  // In a tab in the background, the end may have come unnoticed
  const state = transport.check()
  if (state === 'ended' || state === 'stuck') view.playing = false
  view.seconds = transport.seconds()
}

/** Brings the page up to date, again and again while it plays. */
function refresh(): void {
  if (!opened || failed) return
  const { transport, follower } = opened
  const state = transport.check()
  if (state === 'ended' || state === 'stuck') view.playing = false
  if (state === 'stuck') controls.showNotice('stuck', true)
  const playing = state === 'playing'
  controls.showPlaying(playing)
  controls.showTime(transport.picture())
  controls.showRate(playing ? rate.perSecond(performance.now()) : undefined)
  follower.follow()
  if (playing && !ticking) {
    ticking = true
    requestAnimationFrame(() => {
      ticking = false
      refresh()
    })
  }
}

/** Follows a start, which the browser may refuse. */
function follow(start: Promise<Start>): void {
  controls.showNotice('stuck', false)
  start
    .then((result) => {
      if (result === 'started') rate.start(performance.now())
      if (result !== 'replaced') {
        controls.showNotice('sound', result === 'refused')
      }
      refresh()
    })
    .catch(fail)
  refresh()
}

/** After an error, only a new page can draw another picture. */
function goAfterError(frame: number): void {
  if (!opened) return
  void opened.transport.showPicture(frame)
  view = { ...view, seconds: opened.transport.seconds(), playing: false }
  location.reload()
}

function command(name: Command): void {
  if (!opened) return
  const { transport } = opened
  if (name === 'toggle') {
    if (failed) return
    view.playing = !transport.isPlaying()
    if (view.playing) {
      follow(transport.play())
    } else {
      transport.pause()
      refresh()
    }
    return
  }
  const by = name === 'back' ? -1 : 1
  if (failed) return goAfterError(transport.picture() + by)
  view.playing = false
  transport.step(by)
  controls.showNotice('sound', false)
  refresh()
}

function seek(frame: number, done: boolean): void {
  if (failed) {
    if (done) goAfterError(frame)
  } else if (opened && frame !== opened.transport.picture()) {
    follow(opened.transport.showPicture(frame))
  }
}

async function open(): Promise<void> {
  controls.showView(view.scale, view.exact)
  document.title = await listenForChanges({
    onChange({ used }) {
      if (used || failed) location.reload()
    },
    onLost: (lost) => controls.showNotice('lost', lost),
  })
  const scene = await loadScene()
  await sendFiles(scene.files)
  const host = await createHost(scene, view.scale)
  const { canvas, sound } = host
  const transport = createTransport(scene, createPlayer(sound, scene.seconds))
  await transport.showPicture(frameDueAt(view.seconds, scene))
  const chipIsDone = createFinishedCheck(canvas)
  const follower = createFollower({
    due: transport.picture,
    draw: host.draw,
    now: () => performance.now(),
    async finished() {
      // In a tab in the background nothing is painted, so nothing is drawn
      await Promise.all([chipIsDone(), nextPaint()])
    },
    onShown(frame) {
      canvas.dataset.picture = String(frame)
      rate.add(performance.now())
    },
    onError: fail,
  })
  opened = { transport, follower }
  controls.open(scene, canvas)
  refresh()
  if (view.playing) follow(transport.play())
}

addEventListener('error', ({ error, message }) => fail(error ?? message))
addEventListener('unhandledrejection', ({ reason }) => fail(reason))
addEventListener('visibilitychange', () => rate.start(performance.now()))
addEventListener('pagehide', () => {
  keepTime()
  saveView(view)
})

open().catch(fail)
