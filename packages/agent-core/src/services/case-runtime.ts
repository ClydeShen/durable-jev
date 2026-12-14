import type {
  AgentId,
  BusinessCase,
  EvaluationKind,
  HumanTask,
  HumanTaskTarget,
  JudgeName,
} from '@durable-jev/contracts'
import { type Decision, decideHumanTask, type HumanAction } from '@durable-jev/human-tasks'
import type { Judge, JudgeAnswer } from '@durable-jev/model-providers'
import {
  type CaseFacts,
  type EntityChange,
  evaluateRuleGraph,
  invalidateDependentsOf,
  type LeafEvaluator,
  type RuleDefinition,
  type RuleOutcome,
  scopeKey,
} from '@durable-jev/rule-engine'
import { RecordingJudge } from '../adapters/recording-judge.js'
import type { CaseRecord, CaseRepository } from '../ports/index.js'
import { HumanGateSession } from './human-gate.js'
import { judgementEvaluator } from './judgement-evaluator.js'
import type { RulePack } from './rule-pack.js'

export interface CaseRuntimeOptions<T extends BusinessCase> {
  agentId?: AgentId
  store: CaseRepository<T>
  rulePack: RulePack
  judgeFor(data: T): Judge
  judges?: Partial<Record<JudgeName, (data: T) => Judge>>
  codeEvaluators: ReadonlyMap<string, LeafEvaluator>
  factsOf(data: T): CaseFacts
  now(): string
  roleLabels?: Readonly<Record<string, string>>
}

export interface CaseView<T extends BusinessCase = BusinessCase> {
  record: CaseRecord<T>
  outcomes: RuleOutcome[]
  tasks: HumanTask[]
}

class CaseNotFoundError extends Error {
  constructor(readonly caseId: string) {
    super(`case ${caseId} does not exist`)
    this.name = 'CaseNotFoundError'
  }
}

const pureKinds: ReadonlySet<EvaluationKind> = new Set(['expression', 'lookupTable', 'combinator'])

const chainIdOf = (task: HumanTask) => task.humanTaskId.slice(0, task.humanTaskId.lastIndexOf('#'))

function changedOutcomes(previous: readonly RuleOutcome[], next: readonly RuleOutcome[]) {
  const before = new Map(
    previous.map((outcome) => [`${outcome.ruleId}@${scopeKey(outcome.scope)}`, outcome.status]),
  )
  return next.filter(
    (outcome) => before.get(`${outcome.ruleId}@${scopeKey(outcome.scope)}`) !== outcome.status,
  )
}

function taskEventName(task: HumanTask, gates: HumanGateSession): string {
  if (task.status !== 'OPEN') return 'human_task.closed'
  return gates.wasCarried(task) ? 'human_task.carried_forward' : 'human_task.opened'
}
class CaseJudges<T extends BusinessCase> {
  private readonly used = new Map<string, RecordingJudge>()

  constructor(
    private readonly options: CaseRuntimeOptions<T>,
    private readonly data: T,
  ) {}

  of(rule: RuleDefinition): Judge {
    const name = rule.judgement?.judge
    const key = name ?? 'default'
    const existing = this.used.get(key)
    if (existing) return existing
    const create = name ? this.options.judges?.[name] : this.options.judgeFor
    if (!create) throw new Error(`no ${name} judge for rule ${rule.ruleId}`)
    const recording = new RecordingJudge(create(this.data))
    this.used.set(key, recording)
    return recording
  }

  answers(): JudgeAnswer[] {
    return [...this.used.values()].flatMap((judge) => judge.answers)
  }
}

export class CaseRuntime<T extends BusinessCase = BusinessCase> {
  private readonly queues = new Map<string, Promise<unknown>>()

  constructor(private readonly options: CaseRuntimeOptions<T>) {}

  view(caseId: string): CaseView<T> {
    const record = this.options.store.caseRecord(caseId)
    if (!record) throw new CaseNotFoundError(caseId)
    return {
      record,
      outcomes: this.options.store.outcomes(caseId),
      tasks: this.options.store.tasksOf(caseId),
    }
  }

  submit(input: unknown): Promise<CaseView<T>> {
    const data = this.options.store.parse(input)
    return this.serialized(data.caseId, async () => {
      const { store, now } = this.options
      const previous = store.caseRecord(data.caseId)?.data
      const change = previous ? this.changeBetween(previous, data) : undefined
      store.transaction(() => {
        store.putCase(data, now())
        store.record({
          caseId: data.caseId,
          eventName: 'case.submitted',
          payload: { correlationId: data.correlationId, caseRevision: data.caseRevision },
        })
      })
      return this.evaluateNow(data.caseId, change)
    })
  }

  evaluate(caseId: string, foreign?: readonly RuleOutcome[]): Promise<CaseView<T>> {
    return this.serialized(caseId, () => {
      if (foreign) this.options.store.replaceForeignOutcomes(caseId, foreign)
      return this.evaluateNow(caseId)
    })
  }

  /**
   * Evaluates the pure rules (expressions, tables, combinators) against a candidate data
   * without storing anything. Judgement, human and code rules keep their current outcomes.
   */
  async whatIf(input: T): Promise<RuleOutcome[]> {
    const candidate = this.options.store.parse(input)
    const { store, rulePack, factsOf } = this.options
    const current = [
      ...store.outcomes(candidate.caseId),
      ...store.foreignOutcomes(candidate.caseId),
    ]
    const graph = await evaluateRuleGraph(
      rulePack.ruleSet,
      factsOf(candidate),
      { evaluators: new Map(), parameters: rulePack.parameters },
      { provided: current, executes: (rule) => pureKinds.has(rule.evaluation.kind) },
    )
    return graph.outcomes
  }

  decide(humanTaskId: string, action: HumanAction): Promise<Decision> {
    const task = this.options.store.task(humanTaskId)
    if (!task) {
      return Promise.resolve({
        ok: false,
        reason: 'NOT_FOUND',
        message: `task ${humanTaskId} does not exist`,
      })
    }
    return this.serialized(task.caseId, async () => {
      const current = this.options.store.task(humanTaskId)
      if (!current) {
        return { ok: false, reason: 'NOT_FOUND', message: `task ${humanTaskId} does not exist` }
      }
      const view = this.view(task.caseId)
      const decision = decideHumanTask(current, action, {
        now: this.options.now(),
        currentTarget: this.currentTarget(view, current),
        chainTasks: view.tasks.filter((other) => chainIdOf(other) === chainIdOf(current)),
        roleLabels: this.options.roleLabels,
      })
      if (!decision.ok) return decision
      const { store } = this.options
      store.transaction(() => {
        store.putTasks([decision.task])
        store.record({
          caseId: task.caseId,
          eventName: 'human_task.decided',
          payload: {
            humanTaskId,
            ruleId: task.ruleId,
            status: decision.task.status,
            actor: 'actor' in action ? action.actor : undefined,
          },
        })
      })
      await this.evaluateNow(task.caseId)
      return decision
    })
  }

  private currentTarget(view: CaseView<T>, task: HumanTask): HumanTaskTarget {
    const outcome = view.outcomes.find(
      (candidate) =>
        candidate.ruleId === task.ruleId && scopeKey(candidate.scope) === scopeKey(task.scope),
    )
    return {
      caseRevision: view.record.data.caseRevision,
      entityVersions: view.record.data.entityVersions,
      inputFingerprint: outcome?.inputFingerprint ?? '',
    }
  }

  private evaluatorFor(
    rule: RuleDefinition,
    gates: HumanGateSession,
    judgement: LeafEvaluator,
  ): LeafEvaluator | undefined {
    if (rule.evaluation.kind === 'judgement') return judgement
    if (rule.evaluation.kind === 'humanGate') return gates.evaluator
    return this.options.codeEvaluators.get(rule.evaluation.ref)
  }

  private evaluatorsFor(
    gates: HumanGateSession,
    judges: CaseJudges<T>,
  ): Map<string, LeafEvaluator> {
    const judgement: LeafEvaluator = (input) =>
      judgementEvaluator(judges.of(input.rule), gates)(input)
    return new Map(
      this.options.rulePack.ruleSet.rules.flatMap((rule) => {
        const evaluator = this.evaluatorFor(rule, gates, judgement)
        return evaluator ? [[rule.evaluation.ref, evaluator] as const] : []
      }),
    )
  }

  private changeBetween(previous: T, next: T): EntityChange | undefined {
    const [before, after] = [this.options.factsOf(previous), this.options.factsOf(next)]
    const dimensions = new Set([
      ...Object.keys(before.entityVersions),
      ...Object.keys(after.entityVersions),
    ])
    const entities = [...dimensions].filter(
      (trigger) => before.entityVersions[trigger] !== after.entityVersions[trigger],
    )
    return entities.length > 0 ? { changeId: `r${next.caseRevision}`, entities } : undefined
  }

  private async evaluateNow(caseId: string, change?: EntityChange): Promise<CaseView<T>> {
    const { store, rulePack, factsOf, now } = this.options
    const before = this.view(caseId)
    const affected = change ? invalidateDependentsOf(rulePack.ruleSet, change) : new Set<string>()
    const data = before.record.data
    const gates = new HumanGateSession(data, before.tasks, now())
    const judges = new CaseJudges(this.options, data)
    const graph = await evaluateRuleGraph(
      rulePack.ruleSet,
      factsOf(data),
      { evaluators: this.evaluatorsFor(gates, judges), parameters: rulePack.parameters },
      {
        previous: before.outcomes,
        provided: store.foreignOutcomes(caseId),
        executes: (rule) =>
          this.options.agentId === undefined || rule.owner === this.options.agentId,
      },
    )
    gates.reconcile(graph.outcomes)
    const changeLabel = change && `${change.changeId} (${change.entities.join(', ')})`
    const earlierLabels = new Map(
      before.outcomes.map((outcome) => [
        `${outcome.ruleId}@${scopeKey(outcome.scope)}`,
        outcome.invalidatedBy,
      ]),
    )
    const labelOf = (outcome: RuleOutcome) => {
      if (!changeLabel) return earlierLabels.get(`${outcome.ruleId}@${scopeKey(outcome.scope)}`)
      return affected.has(outcome.ruleId) && !outcome.reused ? changeLabel : undefined
    }
    const outcomes = graph.outcomes.map((outcome) => {
      const invalidatedBy = labelOf(outcome)
      const { invalidatedBy: _stale, ...rest } = outcome
      return invalidatedBy ? { ...rest, invalidatedBy } : rest
    })
    const written = store.transaction(() => {
      const current = store.caseRecord(caseId)
      if (current?.data.caseRevision !== data.caseRevision) return false
      store.replaceOutcomes(caseId, outcomes)
      for (const outcome of before.outcomes.filter((candidate) => affected.has(candidate.ruleId))) {
        store.record({
          caseId,
          eventName: 'result.invalidated',
          payload: {
            ruleId: outcome.ruleId,
            scope: outcome.scope,
            previousStatus: outcome.status,
            change: changeLabel,
          },
        })
      }
      store.putTasks(gates.changes())
      for (const outcome of changedOutcomes(before.outcomes, outcomes)) {
        store.record({
          caseId,
          eventName: 'rule.evaluated',
          payload: {
            ruleId: outcome.ruleId,
            scope: outcome.scope,
            status: outcome.status,
            caseRevision: data.caseRevision,
          },
        })
      }
      for (const answer of judges.answers()) {
        store.record({
          caseId,
          eventName: 'jev.completed',
          payload: {
            questionId: answer.questionId,
            provider: answer.provider,
            modelId: answer.modelId,
            promptVersion: answer.promptVersion,
            inputHash: answer.inputHash,
            judgement: answer.judgement,
            usage: answer.usage,
            durationMs: answer.durationMs,
          },
        })
      }
      for (const task of gates.changes()) {
        store.record({
          caseId,
          eventName: taskEventName(task, gates),
          payload: {
            humanTaskId: task.humanTaskId,
            ruleId: task.ruleId,
            status: task.status,
            caseRevision: task.target.caseRevision,
          },
        })
      }
      return true
    })
    return written ? this.view(caseId) : this.evaluateNow(caseId, change)
  }

  private serialized<Result>(caseId: string, work: () => Promise<Result>): Promise<Result> {
    const previous = this.queues.get(caseId) ?? Promise.resolve()
    const next = previous.then(work, work)
    this.queues.set(
      caseId,
      next.catch(() => undefined),
    )
    return next
  }
}
