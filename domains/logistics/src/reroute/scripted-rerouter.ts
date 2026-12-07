import {
  investigationResultToolId,
  type ObservedToolResult,
  type ScriptedStep,
} from '@durable-jev/domain-contract'
import type { PlanCheck } from './reroute-plan.js'

type CaseResult = { incident: { legId: string } }
type OfferResult = { offerId: string }
type CheckResult = { offerId: string; passes: boolean; checks: PlanCheck[] }

const resultOf = <T>(results: readonly ObservedToolResult[], tool: string) =>
  results.find((result) => result.tool === tool)?.result as T | undefined

function failedRules(check: CheckResult): string {
  return check.checks
    .filter((rule) => rule.status !== 'PASS' && rule.status !== 'NOT_APPLICABLE')
    .map((rule) => rule.ruleId)
    .join(', ')
}

/**
 * Stands in for the model when no real model is allowed: read the case, list offers, pre-check
 * them cheapest first and propose the first that passes, escalating when none does.
 */
export function scriptedRerouter(results: readonly ObservedToolResult[]): ScriptedStep {
  const caseResult = resultOf<CaseResult>(results, 'get-case')
  if (!caseResult) return { call: 'get-case', args: {} }
  const offers = resultOf<OfferResult[]>(results, 'search-capacity-offers')
  if (!offers) {
    return { call: 'search-capacity-offers', args: { legId: caseResult.incident.legId } }
  }
  if (resultOf(results, investigationResultToolId)) {
    return { answer: 'Investigation submitted; waiting for the planner to confirm.' }
  }
  const checked = results
    .filter((result) => result.tool === 'check-plan')
    .map((result) => result.result as CheckResult)
  const rejected = checked
    .filter((check) => !check.passes)
    .map((check) => `${check.offerId} fails ${failedRules(check)}`)
  const passing = checked.find((check) => check.passes)
  if (passing) {
    return {
      call: investigationResultToolId,
      args: {
        decision: 'propose',
        proposal: { offerId: passing.offerId },
        rationale: [
          ...rejected,
          `${passing.offerId} is the cheapest offer that passes every pre-check`,
        ].join('; '),
      },
    }
  }
  const next = offers.find((offer) => !checked.some((check) => check.offerId === offer.offerId))
  if (next) return { call: 'check-plan', args: { offerId: next.offerId } }
  return {
    call: investigationResultToolId,
    args: {
      decision: 'escalate',
      rationale: ['No spare capacity passes the pre-checks', ...rejected].join('; '),
    },
  }
}
