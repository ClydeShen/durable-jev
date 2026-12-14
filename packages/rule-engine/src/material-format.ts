type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const kindsToContract: Readonly<Record<string, string>> = {
  decisionTable: 'lookupTable',
  semantic: 'judgement',
}
const kindsToMaterial: Readonly<Record<string, string>> = {
  lookupTable: 'decisionTable',
  judgement: 'semantic',
}

function renameKinds(evaluation: unknown, kinds: Readonly<Record<string, string>>): unknown {
  if (!isObject(evaluation) || typeof evaluation.kind !== 'string') return evaluation
  return { ...evaluation, kind: kinds[evaluation.kind] ?? evaluation.kind }
}

/** Renames fields in place, so key order (and so file diffs) stays as it was. */
function translate(
  rule: unknown,
  fields: { from: string; to: string; kindField: boolean }[],
  kinds: Readonly<Record<string, string>>,
): unknown {
  if (!isObject(rule)) return rule
  const entries = Object.entries(rule).map(([key, value]): [string, unknown] => {
    const field = fields.find((candidate) => candidate.from === key && !(candidate.to in rule))
    if (!field) return [key, value]
    return [field.to, field.kindField ? renameKinds(value, kinds) : value]
  })
  return Object.fromEntries(entries)
}

/**
 * Translates a rule read from a domain's materials into the rule contract's shape.
 *
 * The materials use the old format (`evaluator`, kinds `decisionTable` and `semantic`, and the
 * `semantic` and `mixing` blocks plus top-level `mixingMatrix`). The owner decided to keep the
 * materials unedited, while the rule contract uses the new names (`evaluation`, kinds
 * `lookupTable` and `judgement`, and the `judgement` and `lookupTable` blocks). Every place that
 * reads material rules goes through this function before validation.
 *
 * A rule already in contract shape passes through unchanged, so a model's proposal in contract
 * shape and a recording in material shape are both accepted.
 */
export function fromMaterialRule(rule: unknown): unknown {
  return translate(
    rule,
    [
      { from: 'evaluator', to: 'evaluation', kindField: true },
      { from: 'semantic', to: 'judgement', kindField: false },
      { from: 'mixing', to: 'lookupTable', kindField: false },
    ],
    kindsToContract,
  )
}

export function fromMaterialRuleSet(document: unknown): unknown {
  if (!isObject(document)) return document
  const entries = Object.entries(document).flatMap(([key, value]): [string, unknown][] => {
    if (key === 'rules' && Array.isArray(value)) return [['rules', value.map(fromMaterialRule)]]
    if (key === 'mixingMatrix' && !('lookupTable' in document)) return [['lookupTable', value]]
    return [[key, value]]
  })
  return Object.fromEntries(entries)
}

/**
 * The inverse of {@link fromMaterialRule}: writes a contract-shaped rule in the materials' old
 * format, for tools that update material files, which must stay in that format.
 */
export function toMaterialRule(rule: unknown): unknown {
  return translate(
    rule,
    [
      { from: 'evaluation', to: 'evaluator', kindField: true },
      { from: 'judgement', to: 'semantic', kindField: false },
      { from: 'lookupTable', to: 'mixing', kindField: false },
    ],
    kindsToMaterial,
  )
}
