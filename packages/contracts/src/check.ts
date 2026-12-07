import { z } from 'zod'

/**
 * Where a rule result applies: a scope kind in camel case plus the identifiers that single out
 * the entity, such as `{ kind: 'claim' }` or `{ kind: 'line', lineId: 'L1' }`. The domain names
 * the kinds and identifiers.
 */
export const checkScopeSchema = z
  .object({ kind: z.string().regex(/^[a-z][a-zA-Z0-9]*$/) })
  .catchall(z.string().min(1))
export type CheckScope = z.infer<typeof checkScopeSchema>
