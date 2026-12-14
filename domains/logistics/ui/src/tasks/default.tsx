import type { Actor, HumanTask } from '@durable-jev/agent-api'
import { useState } from 'react'
import { Button } from '../components/ui/button'
import { Icon } from '../components/ui/icon'
import { Label, Textarea } from '../components/ui/input'
import type { ActionExecutor, AgentClient, TaskFormProps } from '../contracts'
import { OperationEvidenceForm } from './shared/operation-form'
import { TaskCardFrame } from './shared/task-card-frame'
import { useTaskClient } from './shared/task-client'
import { buildApprovalDecision, resolveActor, submitTaskDecision } from './shared/task-submission'

function ApprovalControls({
  task,
  actor,
  client,
  executor,
}: {
  task: HumanTask
  actor: Actor
  client: AgentClient
  executor: ActionExecutor
}) {
  const [comment, setComment] = useState('')
  const commentId = `task-${task.humanTaskId}-comment`

  const submit = (type: 'approve' | 'reject') => {
    const decision = buildApprovalDecision(type, comment)
    const successMessage = `${task.ruleId} ${type === 'approve' ? 'approved' : 'rejected'}`
    void submitTaskDecision({ client, executor, task, actor, decision, successMessage })
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={commentId}>Comment (optional)</Label>
        <Textarea
          id={commentId}
          value={comment}
          onValueChange={setComment}
          placeholder="Add decision note"
          disabled={executor.pending}
          rows={2}
        />
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={executor.pending}
          onClick={() => submit('reject')}
        >
          <Icon name="x" className="size-3.5" />
          <span>Reject</span>
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={executor.pending}
          onClick={() => submit('approve')}
        >
          <Icon name="check" className="size-3.5" />
          <span>Approve</span>
        </Button>
      </div>
    </div>
  )
}

export function DefaultTaskForm({
  task,
  rule,
  rules,
  detail,
  domain,
  executor,
  actor,
}: TaskFormProps) {
  const client = useTaskClient(domain)
  const resolvedActor = resolveActor(actor, task, domain)

  return (
    <TaskCardFrame task={task} rule={rule} rules={rules} detail={detail} domain={domain}>
      {task.taskType === 'OPERATION' ? (
        <OperationEvidenceForm
          task={task}
          domain={domain}
          actor={resolvedActor}
          executor={executor}
        />
      ) : (
        <ApprovalControls task={task} actor={resolvedActor} client={client} executor={executor} />
      )}
    </TaskCardFrame>
  )
}
