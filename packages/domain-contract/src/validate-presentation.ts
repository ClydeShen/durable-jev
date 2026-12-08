import type { DomainDefinition, EntryInput, EntrySection } from './define-domain.js'
import { type DomainIssue, issueAt } from './domain-issue.js'

const eventTypes = [
  'case.completed',
  'investigation.started',
  'investigation.proposed',
  'investigation.confirmed',
  'investigation.rejected',
  'investigation.escalated',
  'investigation.stale',
]

const investigationStatuses = ['RUNNING', 'PROPOSED', 'ESCALATED', 'CONFIRMED', 'REJECTED', 'STALE']

const issue = (path: string, code: string, message: string, valid?: readonly string[]) =>
  issueAt('DomainPresentation', path, code, message, valid)

function inputIssues(path: string, fields: readonly EntryInput[]): DomainIssue[] {
  const paths = fields.map((field) => field.path)
  return fields.flatMap((field, index) => {
    const at = `${path}[${index}]`
    const found: DomainIssue[] = []
    if (paths.indexOf(field.path) !== index) {
      found.push(
        issue(`${at}.path`, 'DUPLICATE_ENTRY_PATH', `input path ${field.path} is declared twice`),
      )
    }
    if ((field.type === 'choice' || field.type === 'tags') && field.choices.length === 0) {
      found.push(issue(`${at}.choices`, 'EMPTY_CHOICES', `input ${field.path} has no choices`))
    }
    if (field.type === 'choice' && field.groupBy !== undefined && !paths.includes(field.groupBy)) {
      found.push(
        issue(
          `${at}.groupBy`,
          'UNKNOWN_ENTRY_PATH',
          `groupBy ${field.groupBy} is not a sibling input`,
          paths,
        ),
      )
    }
    return found
  })
}

function sectionIssues(sections: readonly EntrySection[]): DomainIssue[] {
  return sections.flatMap((section, index) => {
    const at = `presentation.entryForm.sections[${index}]`
    const empty =
      section.fields || section.repeat || section.list
        ? []
        : [issue(at, 'EMPTY_SECTION', `section ${section.title} has no fields, repeat or list`)]
    return [
      ...empty,
      ...inputIssues(`${at}.fields`, section.fields ?? []),
      ...inputIssues(`${at}.repeat.fields`, section.repeat?.fields ?? []),
    ]
  })
}

function summaryIssues(definition: DomainDefinition): DomainIssue[] {
  const form = definition.presentation.entryForm
  if (!form) return []
  const rows = form.summary.flatMap((row, index) => {
    const at = `presentation.entryForm.summary[${index}]`
    if (row.format === 'count' && !row.unit) {
      return [issue(at, 'INCOMPLETE_SUMMARY_ROW', `count row ${row.label} has no unit`)]
    }
    if (row.format === 'route' && !(row.fromPath && row.toPath)) {
      return [
        issue(at, 'INCOMPLETE_SUMMARY_ROW', `route row ${row.label} needs fromPath and toPath`),
      ]
    }
    return []
  })
  const tags = (form.sampleTags ?? []).flatMap((tag, index) => {
    const at = `presentation.entryForm.sampleTags[${index}]`
    const complete = tag.minCount === undefined ? tag.labels : tag.unit
    return complete
      ? []
      : [issue(at, 'INCOMPLETE_SAMPLE_TAG', `tag ${tag.path} needs labels, or minCount and unit`)]
  })
  return [...rows, ...tags]
}

function wordsIssues(definition: DomainDefinition): DomainIssue[] {
  const { presentation, vocabulary } = definition
  const operators = presentation.operators
  const roleIssues = !operators
    ? []
    : [
        ...vocabulary.roles
          .filter((role) => !operators.byRole[role])
          .map((role) =>
            issue(
              'presentation.operators.byRole',
              'MISSING_LABEL',
              `role ${role} has no demo operator`,
              [role],
            ),
          ),
        ...(vocabulary.roles.includes(operators.initialRole)
          ? []
          : [
              issue(
                'presentation.operators.initialRole',
                'UNKNOWN_REFERENCE',
                `initial role ${operators.initialRole} is not a role of the vocabulary`,
                vocabulary.roles,
              ),
            ]),
      ]
  const events = Object.keys(presentation.eventTexts ?? {})
    .filter((type) => !eventTypes.includes(type))
    .map((type) =>
      issue(
        'presentation.eventTexts',
        'UNKNOWN_EVENT',
        `${type} is not an event with declared text`,
        eventTypes,
      ),
    )
  const scopes = Object.entries(presentation.scopes ?? {})
    .filter(([, words]) => !(words.rule && words.name && words.idPath))
    .map(([kind]) =>
      issue(
        `presentation.scopes.${kind}`,
        'INCOMPLETE_SCOPE',
        `scope ${kind} needs rule, name and idPath`,
      ),
    )
  const declared = presentation.investigation?.statusLabels
  const statuses = declared
    ? investigationStatuses
        .filter((status) => !(status in declared))
        .map((status) =>
          issue(
            'presentation.investigation.statusLabels',
            'MISSING_LABEL',
            `investigation status ${status} has no label`,
            investigationStatuses,
          ),
        )
    : []
  const controllers = (presentation.serviceControlRoles ?? [])
    .filter((role) => !vocabulary.roles.includes(role))
    .map((role) =>
      issue(
        'presentation.serviceControlRoles',
        'UNKNOWN_REFERENCE',
        `service control role ${role} is not a role of the vocabulary`,
        vocabulary.roles,
      ),
    )
  const evidence = Object.entries(presentation.evidenceLabels ?? {})
    .filter(([, label]) => !label.trim())
    .map(([field]) =>
      issue(
        `presentation.evidenceLabels.${field}`,
        'MISSING_LABEL',
        `evidence field ${field} has an empty label`,
      ),
    )
  return [...roleIssues, ...events, ...scopes, ...statuses, ...controllers, ...evidence]
}

/** Checks of the console declarations: entry form, summary, sample tags and the console's words. */
export function consolePresentationIssues(definition: DomainDefinition): DomainIssue[] {
  return [
    ...sectionIssues(definition.presentation.entryForm?.sections ?? []),
    ...summaryIssues(definition),
    ...wordsIssues(definition),
  ]
}
