import type { DomainView, HumanTask } from '@durable-jev/agent-api'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { CaseDetail, CaseSummary, Investigation, RuleInfo } from './api'
import { CaseHeader } from './components/CaseHeader'
import { CaseList } from './components/CaseList'
import { RoleChip } from './components/chips'
import { InvestigationPanel } from './components/InvestigationPanel'
import { TaskPanel } from './components/TaskPanel'
import { TopBar } from './components/TopBar'
import { DomainContext } from './domain-context'
import { loadDomainWords } from './labels'

const sources = import.meta.glob<string>('./**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const forbiddenPatterns: { label: string; pattern: RegExp }[] = [
  { label: '/entry-form', pattern: /\/entry-form\b/ },
  { label: '/complete', pattern: /\/complete\b/ },
  { label: '/revisions/', pattern: /\/revisions\// },
  { label: '/incidents/', pattern: /\/incidents\// },
  { label: '/decision', pattern: /\/decision\b/ },
  {
    label: 'POST /cases',
    pattern: /\bPOST\s+\/cases\b|['"][^'"]*\/cases['"][\s\S]{0,120}\bPOST\b/i,
  },
  { label: 'submitEntry', pattern: /\bsubmitEntry\b/ },
  { label: 'entryForm', pattern: /\bentryForm\b/ },
  { label: 'decideProposal', pattern: /\bdecideProposal\b/ },
  { label: 'reportIncident', pattern: /\breportIncident\b/ },
  { label: 'revise', pattern: /\brevise\b/ },
  { label: '.complete(', pattern: /\.complete\(/ },
  { label: '.decide(', pattern: /\.decide\(/ },
]

const sampleDomain = {
  domainId: 'sample',
  coordinatorId: 'coord',
  agentIds: ['coord', 'review'],
  caseName: { singular: 'record', plural: 'records' },
  fieldLabels: {},
  summaryFields: [],
  statusLabels: {
    AWAITING_HUMAN: 'Awaiting review',
    READY: 'Ready to close',
    COMPLETED: 'Closed',
  },
  roleLabels: { reviewer: 'Reviewer', clerk: 'Clerk' },
  caseFacts: [{ path: 'amount', label: 'Amount' }],
  scopes: {},
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: { byRole: {}, initialRole: 'reviewer' },
  evidenceLabels: {},
  completion: {
    role: 'clerk',
    label: 'Confirm closure',
    nextStep: 'Confirm closure',
    doneLabel: 'Closed',
  },
  investigation: {
    agentLabel: 'Investigator',
    deciderRole: 'reviewer',
    confirmLabel: 'Accept proposal',
    nextStep: 'Review proposal',
    lead: 'Incident: {summary}',
    statusLabels: {
      RUNNING: 'Investigating',
      PROPOSED: 'Awaiting a decision',
      ESCALATED: 'Handed to a person',
      CONFIRMED: 'Confirmed',
      REJECTED: 'Rejected',
      STALE: 'Out of date',
    },
    proposalFields: [{ path: 'planId', label: 'Plan', format: 'chip' }],
  },
} as unknown as DomainView

function renderWithDomain(element: ReturnType<typeof createElement>): string {
  loadDomainWords(sampleDomain)
  return renderToStaticMarkup(
    createElement(DomainContext.Provider, { value: sampleDomain }, element),
  )
}

describe('console source guard', () => {
  it('contains no business endpoint paths or business client calls', () => {
    const violations = Object.entries(sources)
      .filter(([file]) => !file.includes('.test.'))
      .flatMap(([file, content]) =>
        forbiddenPatterns
          .filter(({ pattern }) => pattern.test(content))
          .map(({ label }) => `${file}: ${label}`),
      )
    expect(violations).toEqual([])
  })

  it('catches POST /cases variants including /api/cases and lowercase method', () => {
    const postRule = forbiddenPatterns.find(({ label }) => label === 'POST /cases')
    expect(postRule).toBeDefined()
    expect(postRule?.pattern.test("fetch('/api/cases', { method: 'POST' })")).toBe(true)
    expect(postRule?.pattern.test("fetch('/cases', { method: 'post' })")).toBe(true)
  })
})

describe('read-only console rendering', () => {
  const tasks: HumanTask[] = [
    {
      humanTaskId: 't-1',
      caseId: 'CASE-001',
      ruleId: 'R01',
      scope: { kind: 'record' },
      taskType: 'APPROVAL',
      requiredRole: 'reviewer',
      prerequisites: [],
      evidenceRequirements: [],
      target: { caseRevision: 1, entityVersions: {}, inputFingerprint: 'fp-1' },
      status: 'OPEN',
      createdAt: '2026-12-10T08:00:00.000Z',
      expiresAt: '2026-12-11T08:00:00.000Z',
      approvalChain: {
        chainId: 'c-1',
        mode: 'sequential',
        distinctActors: true,
        stepIndex: 0,
        stepCount: 2,
      },
    },
    {
      humanTaskId: 't-2',
      caseId: 'CASE-001',
      ruleId: 'R02',
      scope: { kind: 'record' },
      taskType: 'OPERATION',
      requiredRole: 'clerk',
      prerequisites: [],
      evidenceRequirements: ['checkNote'],
      target: { caseRevision: 1, entityVersions: {}, inputFingerprint: 'fp-2' },
      status: 'OPEN',
      createdAt: '2026-12-10T08:00:00.000Z',
      expiresAt: '2026-12-11T08:00:00.000Z',
    },
  ]

  const rules: RuleInfo[] = [
    {
      ruleId: 'R01',
      title: 'Reviewer sign-off',
      owner: 'review',
      scope: 'record',
      dependsOn: [],
      kind: 'humanGate',
      extension: false,
      definition: { unknownPolicy: 'block', invalidationTriggers: [] },
      parameters: {},
    },
    {
      ruleId: 'R02',
      title: 'Clerk verification',
      owner: 'coord',
      scope: 'record',
      dependsOn: [],
      kind: 'humanGate',
      extension: false,
      definition: { unknownPolicy: 'block', invalidationTriggers: [] },
      parameters: {},
    },
  ]

  it('renders TopBar without any role menu', () => {
    const html = renderWithDomain(createElement(TopBar, { onReset: () => undefined }))
    expect(html).toContain('Policy')
    expect(html).toContain('Reset demo')
    expect(html).not.toContain('role-menu')
    expect(html).not.toContain('role-current')
    expect(html).not.toContain('Switch to')
  })

  it('renders RoleChip as a read-only span without click or switch arrow', () => {
    const html = renderWithDomain(createElement(RoleChip, { forRole: 'reviewer' }))
    expect(html).toContain('<span class="entity-chip"')
    expect(html).toContain('Reviewer')
    expect(html).not.toContain('<button')
    expect(html).not.toContain('⇄')
  })

  it('renders CaseList without a new-case trigger', () => {
    const cases: CaseSummary[] = [
      {
        caseId: 'CASE-001',
        story: 'Sample case story',
        status: 'AWAITING_HUMAN',
        caseRevision: 1,
        waitingOn: ['reviewer'],
        updatedAt: '2026-12-10T08:00:00.000Z',
      },
    ]
    const html = renderWithDomain(
      createElement(CaseList, {
        cases,
        selected: 'CASE-001',
        onSelect: () => undefined,
      }),
    )
    expect(html).toContain('CASE-001')
    expect(html).not.toContain('New record')
  })

  it('renders CaseHeader read-only without completion or demo action buttons', () => {
    const detail = {
      caseId: 'CASE-001',
      status: 'READY',
      caseRevision: 2,
      story: 'Sample case story',
      caseData: { amount: 42 },
      waitingOn: ['clerk'],
      outcomes: [],
      tasks: [],
      investigations: [],
      revisions: [],
      incidents: [],
    } as unknown as CaseDetail
    const html = renderWithDomain(createElement(CaseHeader, { detail, onReset: () => undefined }))
    expect(html).toContain('CASE-001')
    expect(html).toContain('Reset this case')
    expect(html).toContain('Waiting for')
    expect(html).toContain('Clerk')
    expect(html).not.toContain('Confirm closure')
    expect(html).not.toContain('Change the order')
    expect(html).not.toContain('Report an incident')
  })

  it('renders TaskPanel as read-only Open tasks across all roles with no decision forms', () => {
    const html = renderWithDomain(
      createElement(TaskPanel, {
        tasks,
        rules,
        caseId: 'CASE-001',
        onSelectCase: () => undefined,
        onShowRule: () => undefined,
      }),
    )
    expect(html).toContain('Open tasks')
    expect(html).toContain('Reviewer')
    expect(html).toContain('Clerk')
    expect(html).toContain('R01')
    expect(html).toContain('R02')
    expect(html).toContain('Step 1 of 2')
    expect(html).toContain('Field operation')
    expect(html).toContain('Approval')
    expect(html).toContain('Show rule')
    expect(html).not.toContain('My tasks')
    expect(html).not.toContain('Approve')
    expect(html).not.toContain('Reject')
    expect(html).not.toContain('Complete and submit')
    expect(html).not.toContain('<form')
    expect(html).not.toContain('<input')
  })

  it('renders InvestigationPanel read-only with no confirm or reject buttons', () => {
    const investigations: Investigation[] = [
      {
        investigationId: 'inv-1',
        caseId: 'CASE-001',
        caseRevision: 1,
        status: 'PROPOSED',
        incident: { summary: 'Delay detected' },
        proposal: { planId: 'PLAN-9' },
      } as unknown as Investigation,
    ]
    const html = renderWithDomain(createElement(InvestigationPanel, { investigations }))
    expect(html).toContain('PLAN-9')
    expect(html).toContain('Awaiting')
    expect(html).toContain('Reviewer')
    expect(html).not.toContain('Accept proposal')
    expect(html).not.toContain('Reject')
    expect(html).not.toContain('<button')
  })
})
