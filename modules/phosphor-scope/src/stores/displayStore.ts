import { create } from 'zustand'

interface DisplayStore {
  /** Why the picture cannot be drawn, unless the user dismissed it. */
  error: string | null
  setError: (error: string | null) => void
}

export const useDisplayStore = create<DisplayStore>((set) => ({
  error: null,
  setError: (error) => set({ error }),
}))
