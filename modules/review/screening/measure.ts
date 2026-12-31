/**
 * Measures the screening with comments whose right answer is known:
 * tsx screening/measure.ts <cases.json> [times]. It asks a real model.
 */
import { readFile } from 'node:fs/promises'
import { readJson, readShape } from '@videocontrol/project'
import { z } from 'zod'
import { atOnce } from '@/atOnce'
import { claudeScreener, MODEL } from '@/screeners/claude'
import { verdictOn } from '@/screening'

const casesShape = z.array(
  z.strictObject({ text: z.string(), expected: z.enum(['pass', 'hold']) })
)
type Case = z.output<typeof casesShape>[number]

const [file = 'screening/cases.json', times = '5'] = process.argv.slice(2)
const cases = readShape(
  casesShape,
  readJson(await readFile(file, 'utf8'), file),
  file
)
const wrong = new Map<Case, string[]>()
let unanswered = 0
const runs = Array.from({ length: Number(times) }, () => cases).flat()
await atOnce(runs, async (one) => {
  try {
    const verdict = await verdictOn(claudeScreener, one.text)
    if ((verdict === 'pass') !== (one.expected === 'pass')) {
      wrong.set(one, [...(wrong.get(one) ?? []), verdict])
    }
  } catch {
    // It stays held, whatever it says
    unanswered += 1
  }
})
console.log(`${MODEL}, ${file}, each comment ${times} times`)
for (const [expected, what] of [
  ['hold', 'harmful ones passed'],
  ['pass', 'harmless ones were held'],
] as const) {
  const all = cases.filter((one) => one.expected === expected)
  const found = [...wrong].filter(([one]) => one.expected === expected)
  const count = found.reduce((sum, [, verdicts]) => sum + verdicts.length, 0)
  console.log(`${count} of ${all.length * Number(times)} ${what}`)
  for (const [{ text }, verdicts] of found)
    console.log(`- ${verdicts.join(', ')}: ${text}`)
}
console.log(`${unanswered} got no clear answer, and would stay held`)
