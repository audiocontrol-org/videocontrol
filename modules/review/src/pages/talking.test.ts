import { expect, it } from 'vitest'
import { comment, MIKA, ROBIN, SAM, STORM } from '@/comments.fakes'
import { choiceOf } from '@/pages/talking'
import { hasWritten } from '@/talk'

it('knows the choice of the one who looks, and not that of others', () => {
  const comments = [
    comment(1, MIKA, STORM, { kind: 'choice', option: 'Torn' }),
    comment(2, SAM, STORM, { kind: 'question' }),
    comment(3, SAM, STORM, { kind: 'neither' }),
  ]
  expect(choiceOf(comments, MIKA)).toBe('Torn')
  expect(choiceOf(comments, SAM)).toBeNull()
  expect(choiceOf(comments, ROBIN)).toBeUndefined()
  // The director sees what others wrote, and has not answered by that
  expect(hasWritten(comments, ROBIN, STORM)).toBe(false)
})
