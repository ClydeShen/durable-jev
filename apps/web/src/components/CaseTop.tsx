import type { CaseDetail, RuleInfo } from '../api'
import { CaseHeader } from './CaseHeader'
import { InvestigationPanel } from './InvestigationPanel'
import { NextSteps } from './NextSteps'

interface Props {
  detail: CaseDetail
  rules: readonly RuleInfo[]
  onShowRule(ruleId: string): void
  onReset(): void
}

export function CaseTop({ detail, rules, onShowRule, onReset }: Props) {
  return (
    <>
      <CaseHeader detail={detail} onReset={onReset} />
      <NextSteps detail={detail} rules={rules} onShowRule={onShowRule} />
      {detail.investigations.length > 0 && (
        <InvestigationPanel investigations={detail.investigations} />
      )}
    </>
  )
}
