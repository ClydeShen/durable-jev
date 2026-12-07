/**
 * One heading of the policy and the blocks under it, as written (with `**` and backticks). A
 * table or a list keeps one line per row or item; a paragraph is joined into one line.
 */
interface PolicySection {
  heading: string
  /** 2 for a part or appendix, 3 for a subsection such as one destination. */
  level: 2 | 3
  paragraphs: string[]
}

export interface PolicyDocument {
  title: string
  preamble: string[]
  sections: PolicySection[]
}

export interface PolicyClause {
  section: string
  /** The clause paragraph, followed by any later amendment such as "R10 additionally requires R11". */
  paragraphs: string[]
}

function blockText(block: string): string {
  const lines = block
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const lineBlock = lines.every((line) => line.startsWith('|') || line.startsWith('- '))
  return lines.join(lineBlock ? '\n' : ' ')
}

export function policyDocument(markdown: string): PolicyDocument {
  const document: PolicyDocument = { title: '', preamble: [], sections: [] }
  for (const text of markdown
    .split(/\n\s*\n/)
    .map(blockText)
    .filter(Boolean)) {
    const heading = /^(#{1,3}) (.+)$/.exec(text)
    const level = heading?.[1]?.length
    const title = heading?.[2] ?? ''
    if (level === 1) document.title = title
    else if (level)
      document.sections.push({ heading: title, level: level === 2 ? 2 : 3, paragraphs: [] })
    else (document.sections.at(-1)?.paragraphs ?? document.preamble).push(text)
  }
  return document
}

const clauseStart = /^\*\*(R\d{2}|[A-Z]+(?:-[A-Z0-9]+)+)\b[^*]*\*\*\s*/

/**
 * Finds each rule's clause in the policy: a paragraph that opens with the rule id in bold. A
 * later bold mention of the same id with no title amends the clause.
 */
export function policyClauses(document: PolicyDocument): Map<string, PolicyClause> {
  const clauses = new Map<string, PolicyClause>()
  for (const { heading, paragraphs } of document.sections) {
    for (const text of paragraphs) {
      const ruleId = clauseStart.exec(text)?.[1]
      if (!ruleId) continue
      const existing = clauses.get(ruleId)
      if (existing) existing.paragraphs.push(`${heading}: ${text.replaceAll('**', '')}`)
      else clauses.set(ruleId, { section: heading, paragraphs: [text.replaceAll('**', '')] })
    }
  }
  return clauses
}
