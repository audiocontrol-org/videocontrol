export interface MessageSlot {
  show: (message: string | null) => void
  /** Returns a function that clears the message, unless a newer one came. */
  capture: () => () => void
}

/** Keeps track of the age of one message that a store shows. */
export function createMessageSlot(
  set: (message: string | null) => void
): MessageSlot {
  // Counted, because a newer message can have the same text
  let version = 0

  return {
    show(message) {
      version++
      set(message)
    },
    capture() {
      const captured = version
      return () => {
        if (captured === version) set(null)
      }
    },
  }
}
