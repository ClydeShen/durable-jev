import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

const rulesFileSchema = z.object({
  rules: z.array(z.object({ ruleId: z.string(), title: z.string() })),
})

/** The title of each rule, read from the materials' rule pack. */
export function ruleTitlesOf(materialsDirectory: string): ReadonlyMap<string, string> {
  const file = rulesFileSchema.parse(
    JSON.parse(readFileSync(join(materialsDirectory, 'rules.json'), 'utf8')),
  )
  return new Map(file.rules.map((rule) => [rule.ruleId, rule.title]))
}
