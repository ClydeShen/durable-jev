import { defineEvaluator } from '@durable-jev/domain-contract'

interface CoverageTierRow {
  max_prior_claims: number
  allows_theft: number
}

export const policyCoverageCheck = defineEvaluator({
  id: 'policy-coverage-check',
  description:
    'Passes when the claim type is covered by the policy tier and prior claims are within the tier limit',
  owner: 'intake',
  migrations: [
    {
      version: 100,
      name: 'coverage_tier_limits',
      sql: `
        CREATE TABLE coverage_tier_limits (
          tier TEXT PRIMARY KEY,
          max_prior_claims INTEGER NOT NULL,
          allows_theft INTEGER NOT NULL
        );
        INSERT INTO coverage_tier_limits (tier, max_prior_claims, allows_theft)
        VALUES ('basic', 1, 0), ('comprehensive', 3, 1);
      `,
    },
  ],
  create:
    ({ db }) =>
    ({ facts }) => {
      const tier = String(facts.root.facts.coverageTier ?? '')
      const claimType = String(facts.root.facts.claimType ?? '')
      const priorClaims = Number(facts.root.facts.priorClaimsLast12Months ?? 0)
      const row = db
        .prepare('SELECT max_prior_claims, allows_theft FROM coverage_tier_limits WHERE tier = ?')
        .get(tier) as CoverageTierRow | undefined
      if (!row) return { status: 'UNKNOWN' }
      const perilCovered = claimType !== 'theft' || row.allows_theft === 1
      const withinFrequency = priorClaims <= row.max_prior_claims
      return {
        status: perilCovered && withinFrequency ? 'PASS' : 'FAIL',
        observedValue: {
          tier,
          perilCovered,
          withinFrequency,
          maxPriorClaims: row.max_prior_claims,
        },
      }
    },
})
