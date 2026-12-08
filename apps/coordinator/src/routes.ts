import type { AgentStatus as AgentStatusWire, CaseSummary, Endpoints } from '@durable-jev/agent-api'
import {
  type AgentSummary,
  type CaseCatalog,
  type CaseOrchestrator,
  type CaseRuntime,
  type CaseView,
  caseStatusOf,
  catalogCaseOf,
  completeCase,
  coordinatorIdOf,
  enteredCase,
  newCaseId,
  type RulePack,
  reviseCase,
  rolesWaitedOn,
} from '@durable-jev/agent-core'
import type { CaseStore } from '@durable-jev/agent-core/adapters'
import type { BusinessCase } from '@durable-jev/contracts'
import type { DomainDefinition } from '@durable-jev/domain-contract'
import type { HumanAction } from '@durable-jev/human-tasks'
import { HttpError, type IdentityProvider } from '@durable-jev/service-kit'
import { Router } from 'express'
import { z } from 'zod'
import type { TimelineEntry } from './event-log.js'
import type { InvestigationClient } from './investigation-client.js'

/** What `GET /agents` serves for one agent; the summary is the agent's own report. */
export type AgentStatus = Omit<AgentStatusWire, 'summary'> & { summary?: AgentSummary }

export interface CoordinatorDependencies {
  /** The identity port; the app edge chooses the adapter. */
  identity: IdentityProvider
  domain: DomainDefinition
  coordination: { runtime: CaseRuntime; store: CaseStore }
  orchestrator: CaseOrchestrator
  catalog: CaseCatalog
  rulePack: RulePack
  investigations: InvestigationClient
  agentStatuses(): Promise<AgentStatus[]>
  agentCardOf(agentId: string): Promise<Endpoints['GET /agents/:agentId/card']>
  controlUrl?: string
  timeline(caseId: string): TimelineEntry[]
  now(): string
  /** Keeps an order entered in the console as first submitted. */
  recordOrder(entered: BusinessCase): void
  resetDemo(): Promise<void>
  /** Starts one case over from its order as first submitted. */
  resetCase(caseId: string): Promise<void>
}

const decisionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['approve', 'reject']), comment: z.string().optional() }),
  z.object({
    type: z.literal('complete'),
    fields: z.record(z.string(), z.unknown()),
    evidenceRefs: z.array(z.string()).default([]),
  }),
])

function storyOf(domain: DomainDefinition, catalog: CaseCatalog, caseId: string): string {
  const sample = catalogCaseOf(catalog, caseId)
  if (!sample) return ''
  return sample.caseId === caseId
    ? sample.story
    : `A new ${domain.presentation.caseName.singular} based on ${sample.caseId}. ${sample.story}`
}

function summaryOf(view: CaseView, { domain, catalog }: CoordinatorDependencies): CaseSummary {
  const { data } = view.record
  return {
    caseId: data.caseId,
    story: storyOf(domain, catalog, data.caseId),
    status: caseStatusOf(view, domain.completion),
    caseRevision: data.caseRevision,
    waitingOn: rolesWaitedOn(view),
    updatedAt: view.record.updatedAt,
  }
}

const actorHeaderNames = ['x-demo-role', 'x-demo-user']

function caseViews({ coordination, orchestrator }: CoordinatorDependencies) {
  return async (caseId: string): Promise<CaseView> => {
    const record = coordination.store.caseRecord(caseId)
    if (!record) throw new HttpError(404, `case ${caseId} does not exist`)
    const { outcomes, tasks } = await orchestrator.state(caseId)
    return { record, outcomes, tasks }
  }
}

type CaseViewOf = ReturnType<typeof caseViews>

function caseRoutes(router: Router, dependencies: CoordinatorDependencies, caseView: CaseViewOf) {
  const { coordination, orchestrator, catalog, domain, investigations } = dependencies

  router.get('/cases', async (_request, response) => {
    const views = await Promise.all(
      coordination.store.cases().map((record) => caseView(record.data.caseId)),
    )
    response.json(
      views.map((view) => summaryOf(view, dependencies)) satisfies Endpoints['GET /cases'],
    )
  })

  router.get('/cases/:caseId', async (request, response) => {
    const view = await caseView(request.params.caseId)
    const { data: current } = view.record
    const sample = catalogCaseOf(catalog, current.caseId)
    response.json({
      ...summaryOf(view, dependencies),
      caseData: current,
      outcomes: view.outcomes,
      tasks: view.tasks,
      revisions: (sample?.revisions ?? []).map((revision, index) => ({
        index,
        label: revision.label,
        situation: revision.situation,
        outcome: revision.outcome,
        changes: revision.changes ?? [],
        applied: current.caseRevision >= Number(revision.patch.caseRevision ?? 0),
      })),
      incidents: (sample?.incidents ?? []).map((incident, index) => ({
        index,
        label: incident.label,
        situation: incident.situation,
        outcome: incident.outcome,
      })),
      investigations: await investigations.ofCase(current.caseId).catch(() => []),
    } satisfies Endpoints['GET /cases/:caseId'])
  })

  router.get('/cases/:caseId/timeline', async (request, response) => {
    await caseView(request.params.caseId)
    response.json(
      dependencies.timeline(
        request.params.caseId,
      ) satisfies Endpoints['GET /cases/:caseId/timeline'],
    )
  })

  router.post('/cases/:caseId/revisions/:index', async (request, response) => {
    const { data: current } = (await caseView(request.params.caseId)).record
    const revision = catalogCaseOf(catalog, current.caseId)?.revisions[Number(request.params.index)]
    if (!revision) throw new HttpError(404, `no scripted revision ${request.params.index}`)
    await orchestrator.submit(reviseCase(domain, current, revision.patch))
    response.json(summaryOf(await caseView(current.caseId), dependencies))
  })

  router.post('/cases/:caseId/reset', async (request, response) => {
    const { caseId } = (await caseView(request.params.caseId)).record.data
    await dependencies.resetCase(caseId)
    response.json(summaryOf(await caseView(caseId), dependencies))
  })

  router.post('/cases/:caseId/complete', async (request, response) => {
    const { caseId } = request.params
    await caseView(caseId)
    const result = await completeCase(
      orchestrator,
      coordination.store,
      domain.completion,
      domain.presentation.roleLabels,
      caseId,
      dependencies.identity.actorOf(request),
      dependencies.now,
    )
    if (!result.ok) {
      response.status(result.reason === 'ROLE_NOT_ALLOWED' ? 403 : 409).json(result)
      return
    }
    response.json(summaryOf(await caseView(caseId), dependencies))
  })
}

/**
 * The entry point for a new case: the form starts from a sample case, and a submitted case
 * becomes a new case that every agent evaluates from the start.
 */
function orderRoutes(router: Router, dependencies: CoordinatorDependencies, caseView: CaseViewOf) {
  const { coordination, orchestrator, catalog, domain, rulePack } = dependencies
  const newCaseSchema = z.object({
    sampleId: z.string().min(1),
    entry: z.custom<BusinessCase>((value) => domain.caseSchema.parse(value) !== undefined),
  })

  router.get('/domain', (_request, response) => {
    const { presentation, completion, investigations, id } = domain
    const investigation = investigations[0]
    response.json({
      domainId: id,
      coordinatorId: coordinatorIdOf(domain, rulePack),
      agentIds: domain.agents.map((agent) => agent.id),
      caseName: presentation.caseName,
      fieldLabels: presentation.fieldLabels,
      summaryFields: presentation.summaryFields,
      statusLabels: presentation.statusLabels,
      roleLabels: presentation.roleLabels,
      scopes: presentation.scopes ?? {},
      changeLabels: presentation.changeLabels ?? {},
      refusalTexts: presentation.refusalTexts ?? {},
      eventTexts: presentation.eventTexts ?? {},
      checkNotes: presentation.checkNotes ?? {},
      operators: presentation.operators ?? { byRole: {}, initialRole: '' },
      evidenceLabels: presentation.evidenceLabels ?? {},
      serviceControlRoles: presentation.serviceControlRoles ?? [],
      entryForm: presentation.entryForm,
      caseFacts: presentation.caseFacts ?? [],
      completion: presentation.completionAction && {
        role: completion.role,
        ...presentation.completionAction,
      },
      investigation: investigation &&
        presentation.investigation && {
          deciderRole: investigation.deciderRole,
          ...presentation.investigation,
        },
    } satisfies Endpoints['GET /domain'])
  })

  router.get('/entry-form', (_request, response) => {
    response.json({
      samples: [...catalog.values()].map((sample) => ({
        sampleId: sample.caseId,
        story: sample.story,
        entry: sample.data,
      })),
      options: domain.presentation.entryForm?.options ?? {},
    } satisfies Endpoints['GET /entry-form'])
  })

  router.post('/cases', async (request, response) => {
    const { sampleId, entry } = newCaseSchema.parse(request.body)
    if (!catalog.has(sampleId)) throw new HttpError(404, `no sample ${sampleId}`)
    const caseId = newCaseId(
      sampleId,
      coordination.store.cases().map((record) => record.data.caseId),
    )
    const entered = enteredCase(domain, entry, caseId)
    dependencies.recordOrder(entered)
    await orchestrator.submit(entered)
    response.status(201).json(summaryOf(await caseView(caseId), dependencies))
  })
}

function investigationRoutes(
  router: Router,
  dependencies: CoordinatorDependencies,
  caseView: CaseViewOf,
) {
  const { orchestrator, catalog, domain, investigations } = dependencies

  router.post('/cases/:caseId/incidents/:index', async (request, response) => {
    const { caseId } = (await caseView(request.params.caseId)).record.data
    const scripted = catalogCaseOf(catalog, caseId)?.incidents[Number(request.params.index)]
    if (!scripted) throw new HttpError(404, `no scripted incident ${request.params.index}`)
    response
      .status(202)
      .json(
        (await investigations.report(
          caseId,
          scripted.incident,
        )) satisfies Endpoints['POST /cases/:caseId/incidents/:index'],
      )
  })

  router.post('/investigations/:investigationId/decision', async (request, response) => {
    const { type } = z.object({ type: z.enum(['confirm', 'reject']) }).parse(request.body)
    const headers = Object.fromEntries(
      actorHeaderNames.flatMap((name) => {
        const value = request.header(name)
        return value ? [[name, value]] : []
      }),
    )
    const result = await investigations.decide(request.params.investigationId, type, headers)
    const { data: current } = (await caseView(result.investigation.caseId)).record
    if (result.patch) await orchestrator.submit(reviseCase(domain, current, result.patch))
    response.json(summaryOf(await caseView(current.caseId), dependencies))
  })
}

function taskRoutes(router: Router, { orchestrator, identity, domain }: CoordinatorDependencies) {
  router.get('/tasks', async (request, response) => {
    const role =
      request.query.role === undefined
        ? undefined
        : z.enum(domain.vocabulary.roles).parse(request.query.role)
    const tasks = await orchestrator.openTasks()
    response.json(
      tasks.filter(
        (task) => role === undefined || task.requiredRole === role,
      ) satisfies Endpoints['GET /tasks'],
    )
  })

  router.post('/tasks/:taskId/decision', async (request, response) => {
    const body = decisionSchema.parse(request.body)
    const action: HumanAction = { ...body, actor: identity.actorOf(request) }
    const decision = await orchestrator.decide(request.params.taskId, action)
    if (!decision.ok) {
      response.status(decision.reason === 'NOT_FOUND' ? 404 : 422).json(decision)
      return
    }
    response.json(decision satisfies Endpoints['POST /tasks/:taskId/decision'])
  })
}

function ruleAndAgentRoutes(
  router: Router,
  { rulePack, agentStatuses, agentCardOf }: CoordinatorDependencies,
) {
  router.get('/policy', (_request, response) => {
    response.json({
      version: rulePack.policyVersion,
      ...rulePack.policy,
    } satisfies Endpoints['GET /policy'])
  })

  router.get('/rules', (_request, response) => {
    response.json({
      ruleSetVersion: rulePack.ruleSet.ruleSetVersion,
      rules: rulePack.ruleSet.rules.map((rule) => ({
        ruleId: rule.ruleId,
        title: rule.title,
        owner: rule.owner,
        scope: rule.scope,
        dependsOn: rule.dependsOn,
        kind: rule.evaluation.kind,
        extension: rule.applicability !== undefined,
        clause: rulePack.clauses.get(rule.ruleId),
        definition: {
          appliesWhen: rule.appliesWhen,
          applicability: rule.applicability,
          expression: rule.expression,
          judgement: rule.judgement && {
            judge: rule.judgement.judge,
            question: rule.judgement.question,
            passWhen: rule.judgement.passWhen,
            whenUncertain: rule.judgement.whenUncertain,
          },
          humanGate: rule.humanGate,
          combiner: rule.combiner,
          mixing: rule.mixing,
          unknownPolicy: rule.unknownPolicy,
          invalidationTriggers: rule.invalidationTriggers,
        },
        parameters: Object.fromEntries(
          rule.parameters.map((name) => [name, rulePack.parameters[name]]),
        ),
      })),
    } satisfies Endpoints['GET /rules'])
  })

  router.get('/agents', async (_request, response) => {
    response.json((await agentStatuses()) satisfies Endpoints['GET /agents'])
  })

  router.get('/agents/:agentId/card', async (request, response) => {
    response.json(await agentCardOf(request.params.agentId))
  })
}

function demoRoutes(router: Router, dependencies: CoordinatorDependencies) {
  const control = () => {
    if (!dependencies.controlUrl) throw new HttpError(404, 'demo control is not available')
    return dependencies.controlUrl
  }

  router.get('/demo/services', async (_request, response) => {
    response.json(await (await fetch(`${control()}/services`)).json())
  })

  router.post('/demo/services/:name/:verb', async (request, response) => {
    const { name, verb } = request.params
    if (verb !== 'crash' && verb !== 'start')
      throw new HttpError(400, 'verb must be crash or start')
    const result = await fetch(`${control()}/services/${name}/${verb}`, { method: 'POST' })
    response.status(result.status).json(await result.json())
  })

  router.post('/demo/reset', async (_request, response) => {
    await dependencies.resetDemo()
    response.json({
      cases: dependencies.coordination.store.cases().length,
    } satisfies Endpoints['POST /demo/reset'])
  })
}

export function coordinatorRoutes(dependencies: CoordinatorDependencies): Router {
  const router = Router()
  const caseView = caseViews(dependencies)
  caseRoutes(router, dependencies, caseView)
  orderRoutes(router, dependencies, caseView)
  investigationRoutes(router, dependencies, caseView)
  taskRoutes(router, dependencies)
  ruleAndAgentRoutes(router, dependencies)
  demoRoutes(router, dependencies)
  return router
}
