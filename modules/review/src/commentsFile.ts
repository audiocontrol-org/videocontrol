/** Keeps what people wrote in a file of the project. */
import { join } from 'node:path'
import { readIfThere, writeJson } from '@videocontrol/command'
import { readJson, readShape } from '@videocontrol/project'
import { commentsShape } from '@/comments'
import { reviewIn } from '@/files'
import type { Comment } from '@/view'

const fileIn = (folder: string): string =>
  join(reviewIn(folder), 'comments.json')

export async function readComments(
  folder: string
): Promise<readonly Comment[]> {
  const file = fileIn(folder)
  const text = await readIfThere(file)
  return text === undefined
    ? []
    : readShape(commentsShape, readJson(text, file), file)
}

/**
 * Adds one at the end, and returns its number. One at a time. One that is there
 * already keeps its number.
 */
export async function addComment(
  folder: string,
  comment: Omit<Comment, 'id'>
): Promise<number> {
  const comments = await readComments(folder)
  const { key } = comment
  const there = comments.find((one) => key !== undefined && one.key === key)
  if (there) return there.id
  const id = Math.max(0, ...comments.map((one) => one.id)) + 1
  await writeJson(fileIn(folder), [...comments, { id, ...comment }])
  return id
}
