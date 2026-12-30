/** The words on the buttons that bind. The record keeps them as what was said. */
import type { Lockable } from '@/view'

export const lockLabel = ({
  isAgain,
  title,
}: Pick<Lockable, 'isAgain' | 'title'>): string =>
  `${isAgain ? 'Lock again' : 'Lock'}: ${title}`

export const decideLabel = (option: string): string => `Decide: ${option}`
