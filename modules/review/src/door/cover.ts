/** What opens over a page from the bar. Only one thing does at a time. */
import { useEffect, useRef, useState } from 'react'

export type Cover = 'menu' | 'contents'

export interface Covering {
  open: Cover | undefined
  /** Opens it, or closes it if it is open. */
  toggle(cover: Cover, button: HTMLElement): void
  close(): void
}

/** What nobody can reach while something lies over it. */
export const outOfReach = (isBehind: boolean): { inert?: '' } =>
  isBehind ? { inert: '' } : {}

export function useCover(): Covering {
  const [open, setOpen] = useState<Cover>()
  const opener = useRef<HTMLElement>()
  useEffect(() => {
    if (open === undefined) return
    const leave = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return
      setOpen(undefined)
      // Or a keyboard would begin at the top again
      opener.current?.focus()
    }
    document.addEventListener('keydown', leave)
    return () => document.removeEventListener('keydown', leave)
  }, [open])
  return {
    open,
    toggle(cover, button) {
      opener.current = button
      setOpen(open === cover ? undefined : cover)
    },
    close: () => setOpen(undefined),
  }
}
