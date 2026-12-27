import { create } from 'zustand'

export type SetParam<Params> = <K extends keyof Params>(
  name: K,
  value: Params[K]
) => void

/** A store of independent settings, which one function changes. */
export function createParamStore<Params extends object>(defaults: Params) {
  return create<{ params: Params; set: SetParam<Params> }>((set) => ({
    params: defaults,
    set: (name, value) =>
      set(({ params }) => ({ params: { ...params, [name]: value } })),
  }))
}
