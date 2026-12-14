import { defineEvaluator } from '@durable-jev/domain-contract'

interface CoverageTierLimit {
  maxPriorClaims: number
  allowsTheft: boolean
}

const coverageTierLimits: Record<string, CoverageTierLimit> = {
  basic: { maxPriorClaims: 1, allowsTheft: false },
  comprehensive: { maxPriorClaims: 3, allowsTheft: true },
}

export const policyCoverageCheck = defineEvaluator({
  id: 'policy-coverage-check',
  description:
    'Passes when the claim type is covered by the policy tier and prior claims are within the tier limit',
  owner: 'intake',
  create:
    () =>
    ({ facts }) => {
      const tier = String(facts.root.facts.coverageTier ?? '')
      const claimType = String(facts.root.facts.claimType ?? '')
      const priorClaims = Number(facts.root.facts.priorClaimsLast12Months ?? 0)
      const limit = coverageTierLimits[tier]
      if (!limit) return { status: 'UNKNOWN' }
      const perilCovered = claimType !== 'theft' || limit.allowsTheft
      const withinFrequency = priorClaims <= limit.maxPriorClaims
      return {
        status: perilCovered && withinFrequency ? 'PASS' : 'FAIL',
        observedValue: {
          tier,
          perilCovered,
          withinFrequency,
          maxPriorClaims: limit.maxPriorClaims,
        },
      }
    },
})
