/** The videos that the one who asks can open at this place. */
import type { Account } from '@/view'

/** Where the gate lists them. */
export const VIDEOS = '/videos.json'

export interface VideoHere {
  name: string
  title: string
  stage: string
}

/** Who looks, as the menu says it. */
export type Visitor = Pick<Account, 'name' | 'isDirector' | 'isLoggedIn'>

export interface Here {
  me: Visitor
  /** By their titles. */
  videos: readonly VideoHere[]
}

export async function videosHere(): Promise<Here> {
  const answer = await fetch(VIDEOS)
  if (!answer.ok) throw new Error(await answer.text())
  return answer.json()
}
