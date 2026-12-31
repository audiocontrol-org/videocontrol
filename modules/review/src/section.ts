/**
 * The part of the store that belongs to one video. It is a store of its own, so
 * whatever works with a store works with one video, and reaches no other one.
 */
import { z } from 'zod'
import { idsIn, KEYS, type ReviewStore } from '@/store'

/** What the place itself answers to. */
const TAKEN: readonly string[] = ['door', 'login', 'logout', 'store']

/** The name of a video in its address. */
export const videoName = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{0,59}$/,
    'must be made of small letters, digits and "-", such as "paper-boat"'
  )
  .refine((name) => !TAKEN.includes(name), 'is a name that the place needs')

/** Of the name of a video. */
export const LONGEST_NAME = 60

const TRIAL_NAME = /^_[a-z0-9-]{1,60}$/

/** Whether it is made up, to try a place. No video of a person has such a name. */
export const isTrial = (name: string): boolean => TRIAL_NAME.test(name)

export const isName = (name: string): boolean =>
  isTrial(name) || videoName.safeParse(name).success

export function sectionOf(store: ReviewStore, name: string): ReviewStore {
  if (!isName(name)) throw new Error(`"${name}" is no name of a video`)
  const prefix = `${KEYS.videos}${name}/`
  return {
    get: (key) => store.get(`${prefix}${key}`),
    set: (key, value, mark) => store.set(`${prefix}${key}`, value, mark),
    list: async (start) =>
      (await idsIn(store, `${prefix}${start}`)).map(
        (rest) => `${start}${rest}`
      ),
    delete: (key) => store.delete(`${prefix}${key}`),
  }
}
