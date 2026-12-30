/** The controls around the picture. They only show and ask, and draw nothing. */
import { lastPicture, type Animation } from '@videocontrol/animation'
import { timeText } from '@/clock'
import { commandFor, type Command } from '@/page/keys'
import { SCALES, type Scale } from '@/page/saved'
import type { ErrorInfo } from '@/thrown'

/** What the user asks for. */
export interface Requests {
  command(command: Command): void
  /** While the slider is moved. "done" is false until it is let go. */
  seek(frame: number, done: boolean): void
  resize(scale: Scale): void
  exact(on: boolean): void
}

export interface Controls {
  /** Lets the controls be used, for this animation and picture. */
  open(animation: Animation, canvas: HTMLCanvasElement): void
  showView(scale: Scale, exact: boolean): void
  showTime(frame: number): void
  showPlaying(playing: boolean): void
  /** Undefined while nothing is played, or it is too early to say. */
  showRate(perSecond: number | undefined): void
  showNotice(kind: Notice, on: boolean): void
  /** Shows an error in the place of the picture. */
  showError(error: ErrorInfo): void
}

const NOTICES = {
  sound:
    'The browser plays no sound before you click in the page. Press Play to go on.',
  stuck: 'The sound has stopped by itself. Press Play to go on.',
  copy: 'The browser did not copy the time. Select it and copy it yourself.',
  lost: 'The preview is no longer running, so changes do not show. Start it again and open its new address.',
} as const
export type Notice = keyof typeof NOTICES

/** How long the button says that the time is copied, in milliseconds. */
const COPIED = 1500

function find<Kind extends Element>(
  selector: string,
  kind: new () => Kind
): Kind {
  const found = document.querySelector(selector)
  if (!(found instanceof kind)) throw new Error(`The page has no ${selector}`)
  return found
}

function setText(element: Element, text: string): void {
  // Also the same text again would be read out
  if (element.textContent !== text) element.textContent = text
}

export function createControls(requests: Requests): Controls {
  const button = (selector: string) => find(selector, HTMLButtonElement)
  const part = (id: string) => find(`#${id}`, HTMLElement)
  const stage = part('stage')
  const slider = find('#slider', HTMLInputElement)
  const toggle = button('#toggle')
  const copy = button('#copy')
  const exact = button('#exact')
  const sizes = SCALES.map(
    (scale) => [scale, button(`[data-scale="${scale}"]`)] as const
  )
  const notices = new Set<Notice>()
  let animation: Animation | undefined
  let drawn = ''

  function listen(): void {
    toggle.onclick = () => requests.command('toggle')
    button('#back').onclick = () => requests.command('back')
    button('#forward').onclick = () => requests.command('forward')
    slider.oninput = () => requests.seek(slider.valueAsNumber, false)
    slider.onchange = () => requests.seek(slider.valueAsNumber, true)
    exact.onclick = () => requests.exact(exact.ariaPressed !== 'true')
    for (const [scale, size] of sizes) {
      size.onclick = () => requests.resize(scale)
    }
    copy.onclick = () => void copyTime()

    addEventListener('keydown', (event) => {
      const command = commandFor(event)
      if (!command) return
      // The focused button or slider would act on the same key
      event.preventDefault()
      if (command !== 'nothing' && animation) requests.command(command)
    })
    // Firefox presses a button only when the space bar comes up again
    addEventListener('keyup', (event) => {
      if (commandFor(event)) event.preventDefault()
    })
  }

  function showNotice(kind: Notice, on: boolean): void {
    if (on) notices.add(kind)
    else notices.delete(kind)
    setText(part('notice'), [...notices].map((name) => NOTICES[name]).join(' '))
  }

  async function copyTime(): Promise<void> {
    const text = part('time').textContent ?? ''
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      showNotice('copy', true)
      return
    }
    showNotice('copy', false)
    setText(copy, 'Copied')
    setTimeout(() => setText(copy, 'Copy time'), COPIED)
  }

  function setDensity(): void {
    stage.style.setProperty('--density', String(devicePixelRatio))
  }

  listen()
  setDensity()
  // The zoom of the browser changes it, and so does another screen
  addEventListener('resize', setDensity)

  return {
    open(opened, canvas) {
      animation = opened
      slider.max = String(lastPicture(animation))
      setText(part('length'), `of ${animation.seconds.toFixed(2)} s`)
      drawn = `${canvas.width} × ${canvas.height}`
      stage.style.setProperty('--width', String(canvas.width))
      stage.style.setProperty('--height', String(canvas.height))
      canvas.role = 'img'
      canvas.ariaLabel = 'The picture at this time'
      stage.append(canvas)
      for (const each of [slider, ...document.querySelectorAll('button')]) {
        each.disabled = false
      }
    },

    showView(scale, isExact) {
      for (const [each, size] of sizes) {
        size.ariaPressed = String(each === scale)
      }
      exact.ariaPressed = String(isExact)
      stage.classList.toggle('exact', isExact)
    },

    showTime(frame) {
      if (!animation) return
      const text = timeText(frame, animation)
      setText(part('time'), text)
      slider.valueAsNumber = frame
      slider.ariaValueText = `${text} seconds`
    },

    showPlaying(playing) {
      toggle.classList.toggle('playing', playing)
      toggle.ariaLabel = playing ? 'Pause' : 'Play'
    },

    showRate(perSecond) {
      const rate =
        perSecond === undefined || !animation
          ? ''
          : `, ${Math.round(perSecond)} of ${Number(animation.frameRate.toFixed(2))} pictures a second`
      setText(part('drawn'), drawn + rate)
    },

    showNotice,

    showError({ message, place }) {
      stage.querySelector('canvas')?.remove()
      setText(part('message'), message)
      setText(part('place'), place ? `In ${place}` : '')
      part('place').hidden = !place
      part('error').hidden = false
      toggle.disabled = true
    },
  }
}
