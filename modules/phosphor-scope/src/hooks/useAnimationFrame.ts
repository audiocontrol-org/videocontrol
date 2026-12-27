import { useEffect } from 'react'

/** Calls back on every animation frame, with the browser's time for it. */
export function useAnimationFrame(callback: (timestamp: number) => void) {
  useEffect(() => {
    const animate = (timestamp: number) => {
      request = requestAnimationFrame(animate)
      callback(timestamp)
    }
    let request = requestAnimationFrame(animate)

    return () => cancelAnimationFrame(request)
  }, [callback])
}
