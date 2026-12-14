import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DomainDefinition } from '@durable-jev/domain-contract'
import { ScriptedJudge } from '@durable-jev/model-providers'
import { afterAll, describe, expect, it } from 'vitest'
import { assembleAgent } from './agent-assembly.js'

const directory = mkdtempSync(join(tmpdir(), 'assembly-'))
afterAll(() => rmSync(directory, { recursive: true, force: true }))

const rule = {
  ruleId: 'R01',
  version: '1',
  title: 'Note acceptable',
  owner: 'review',
  scope: 'claim',
  dependsOn: [],
  evaluation: { kind: 'judgement', ref: 'R01' },
  judgement: {
    promptVersion: 'q1-v1',
    judge: 'llm',
    question: { kind: 'open', text: 'Is the note acceptable?' },
    state: { note: 'claim.note' },
    passWhen: { confidenceAtLeast: 0.8 },
    whenUncertain: { requiredRole: 'reviewer', expiresAfterHours: 24 },
  },
  unknownPolicy: 'block',
  inputPaths: [],
  parameters: [],
  invalidationTriggers: ['amount'],
}
writeFileSync(join(directory, 'rules.json'), JSON.stringify({ ruleSetVersion: 't', rules: [rule] }))
writeFileSync(
  join(directory, 'policy-parameters.json'),
  JSON.stringify({ policyVersion: 'policy-v1', parameters: {} }),
)
writeFileSync(
  join(directory, 'policy-v1.md'),
  '# Policy\n\nA policy.\n\n## Part A. Claims\n\n**R01 Note acceptable.** The note is acceptable.\n',
)

const domain = {
  id: 'stub',
  materialsDirectory: directory,
  vocabulary: {
    rootScope: 'claim',
    scopes: ['claim'],
    roles: ['reviewer'],
    invalidationTriggers: ['amount'],
  },
  agents: [{ id: 'review' }, { id: 'intake' }],
  investigations: [],
  evaluators: [],
  presentation: { roleLabels: { reviewer: 'Reviewer' } },
} as unknown as DomainDefinition

const base = {
  domain,
  databasePath: ':memory:',
  judgeFor: () => new ScriptedJudge([]),
  now: () => '2026-12-10T08:00:00.000Z',
}

describe('assembleAgent judges', () => {
  it('refuses an agent that owns a rule naming a judge the options do not provide', () => {
    expect(() => assembleAgent({ ...base, agentId: 'review' })).toThrow(
      'agent review has no llm judge for rule R01',
    )
    expect(() =>
      assembleAgent({ ...base, agentId: 'review', judges: { jev: () => new ScriptedJudge([]) } }),
    ).toThrow('agent review has no llm judge for rule R01')
  })

  it('assembles when the named judge is provided, and for an agent that does not own the rule', () => {
    const provided = assembleAgent({
      ...base,
      agentId: 'review',
      judges: { llm: () => new ScriptedJudge([]) },
    })
    provided.store.db.close()
    const other = assembleAgent({ ...base, agentId: 'intake' })
    other.store.db.close()
  })
})
