/**
 * One problem `validateDomain` found. `code` is a stable identifier, such as `DUPLICATE_ID`,
 * `UNKNOWN_REFERENCE` or a rule engine code like `MISSING_REFERENCE`. `contractType` names the type
 * to read in the contract (`DomainDefinition`, `EvaluatorDefinition`, `ToolDefinition`, `InvestigationDefinition`, `DomainCompletion`,
 * `AgentDeclaration`, `DomainPresentation`, `RuleDefinition` or `CaseFile`); `path` locates the
 * value, such as `evaluators[1].id`. `validValues` lists what would have been accepted.
 */
export interface DomainIssue {
  code: string
  contractType: string
  path: string
  ruleId?: string
  message: string
  validValues?: string[]
}

/** The result of `validateDomain`: `valid` is true exactly when `issues` is empty. */
export interface DomainValidation {
  valid: boolean
  issues: DomainIssue[]
}

/** Where a value sits in a definition, and the contract type that describes it. */
export function issueAt(
  contractType: string,
  path: string,
  code: string,
  message: string,
  validValues?: readonly string[],
): DomainIssue {
  return {
    code,
    contractType,
    path,
    message,
    ...(validValues ? { validValues: [...validValues] } : {}),
  }
}
