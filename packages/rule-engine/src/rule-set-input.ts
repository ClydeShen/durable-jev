import { fromMaterialRuleSet } from './material-format.js'
import type { RuleConstraints } from './validate-rule-set.js'

type JsonObject = Record<string, unknown>

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Turns a rule pack document as stored (material field names) into the input of
 * `validateRuleSet`: rules are translated to contract names, the root scope of the constraints
 * fills a missing `rootScope`, and the classification of the constraints is the base of the
 * `selection` (the document's own selection wins). A document that is not an object is returned
 * unchanged so the validator reports it.
 */
export function ruleSetInput(document: unknown, constraints: RuleConstraints): unknown {
  const translated = fromMaterialRuleSet(document)
  if (!isObject(translated)) return translated
  return {
    rootScope: constraints.rootScope,
    ...translated,
    ...(isObject(translated.selection)
      ? { selection: { ...constraints.classification, ...translated.selection } }
      : {}),
  }
}
