/** Pictures that can be seen alone, as large as the screen. */
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Picture } from '@/pages/parts'

/** Four corners that move apart: as large as the screen. */
export const Corners = (): JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 20 20">
    <path
      d="M8 2H2V8M12 18H18V12M2 2L8 8M18 18L12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    />
  </svg>
)
/** How much larger a tap makes it, at least. */
const LARGER = 2

interface Size {
  width: number
  height: number
}
/** A place in a picture, from 0 to 1 in both directions. */
interface Spot {
  x: number
  y: number
}

/** Fills the screen in both directions, and is well above the size that fits. */
function largerSize(picture: HTMLImageElement, screen: Size): Size {
  const across = screen.width / picture.naturalWidth
  const down = screen.height / picture.naturalHeight
  const scale = Math.max(across, down, Math.min(across, down) * LARGER)
  return {
    width: picture.naturalWidth * scale,
    height: picture.naturalHeight * scale,
  }
}

function Alone({
  id,
  alt,
  close,
}: {
  id: string
  alt: string
  close(): void
}): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  const screen = useRef<HTMLButtonElement>(null)
  const [larger, setLarger] = useState<{ size: Size; at: Spot }>()
  // A dialog of the browser keeps everything behind it out of reach, closes
  // with Escape and gives the focus back
  useEffect(() => dialog.current?.showModal(), [])
  useEffect(() => {
    const area = screen.current?.parentElement
    if (!area || !larger) return
    const { size, at } = larger
    area.scrollTo(
      size.width * at.x - area.clientWidth / 2,
      size.height * at.y - area.clientHeight / 2
    )
  }, [larger])

  function change({ currentTarget, clientX, clientY, detail }: MouseEvent) {
    const picture = currentTarget.querySelector('img')
    if (larger || !picture) return setLarger(undefined)
    const area = {
      width: currentTarget.clientWidth,
      height: currentTarget.clientHeight,
    }
    // A keyboard does not point at anything
    const at =
      detail === 0
        ? { x: 0.5, y: 0.5 }
        : { x: clientX / area.width, y: clientY / area.height }
    setLarger({ size: largerSize(picture, area), at })
  }
  return (
    <dialog ref={dialog} className="alone" aria-label={alt} onClose={close}>
      <div>
        <button
          ref={screen}
          type="button"
          className={larger && 'is-larger'}
          style={larger?.size}
          aria-label={larger ? 'Show all of it' : 'Make it larger'}
          onClick={change}
        >
          <Picture id={id} alt={alt} />
        </button>
      </div>
      <button
        type="button"
        className="solid"
        onClick={() => dialog.current?.close()}
      >
        Close
      </button>
    </dialog>
  )
}

export function Viewable(props: {
  id: string
  alt: string
  loading?: 'lazy'
}): JSX.Element {
  const { id, alt } = props
  const [isAlone, setAlone] = useState(false)
  return (
    <>
      <button
        type="button"
        className="see"
        aria-label={`See it full screen: ${alt}`}
        onClick={() => setAlone(true)}
      >
        <Picture {...props} />
        <Corners />
      </button>
      {isAlone && <Alone id={id} alt={alt} close={() => setAlone(false)} />}
    </>
  )
}
