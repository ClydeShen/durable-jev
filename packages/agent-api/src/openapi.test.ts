import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { endpoints } from './endpoints.js'
import { openApiDocument } from './openapi.js'

const committed = fileURLToPath(new URL('../openapi.json', import.meta.url))

describe('published OpenAPI document', () => {
  it('matches the endpoint declarations', () => {
    expect(
      JSON.parse(readFileSync(committed, 'utf8')),
      'packages/agent-api/openapi.json is out of date with the schemas; run pnpm build, then pnpm agent-api:openapi',
    ).toEqual(openApiDocument())
  })

  it('describes every endpoint with its status and a refusal body', () => {
    const { paths } = openApiDocument()
    const operations = Object.entries(endpoints).map(([key, spec]) => {
      const [method = '', route = ''] = key.split(' ')
      const operation = paths[route.replaceAll(/:(\w+)/g, '{$1}')]?.[method.toLowerCase()] as
        | { responses: Record<string, unknown> }
        | undefined
      return { key, status: String(spec.status ?? 200), responses: operation?.responses }
    })
    for (const { key, status, responses } of operations) {
      expect(Object.keys(responses ?? {}), key).toEqual([status, 'default'])
    }
  })
})
