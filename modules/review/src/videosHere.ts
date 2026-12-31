/** The videos that the one who asks can open at this place. */

/** Where the gate lists them. */
export const VIDEOS = '/videos.json'

export interface VideoHere {
  name: string
  title: string
}

export async function videosHere(): Promise<readonly VideoHere[]> {
  const answer = await fetch(VIDEOS)
  if (!answer.ok) throw new Error(await answer.text())
  return answer.json()
}
