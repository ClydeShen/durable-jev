import { z } from 'zod'
import { type EndpointSpec, endpoints, errorResponse } from './endpoints.js'

type JsonSchema = Record<string, unknown>

interface OpenApiDocument {
  openapi: '3.1.0'
  info: { title: string; version: string; description: string }
  servers: { url: string }[]
  paths: Record<string, Record<string, unknown>>
  components: { schemas: Record<string, JsonSchema> }
}

const statusDescriptions: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
}

const actorHeaders = [
  { name: 'x-demo-role', required: true, schema: { type: 'string' } },
  { name: 'x-demo-user', required: false, schema: { type: 'string' } },
]

const schemaRefPrefix = '#/$defs/'
const componentRefPrefix = '#/components/schemas/'

/** The JSON Schema of one wire schema; the named schemas it uses go to `components`. */
function convert(schema: z.ZodType, components: Record<string, JsonSchema>): JsonSchema {
  const { $schema, $defs, ...root } = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
    override: ({ zodSchema, jsonSchema }) => {
      if (zodSchema._zod.def.type === 'custom') jsonSchema.type = 'object'
    },
  }) as JsonSchema & { $defs?: Record<string, JsonSchema> }
  Object.assign(components, $defs)
  return root
}

function pathParameterNames(path: string): string[] {
  return [...path.matchAll(/:(\w+)/g)].map((match) => match[1] ?? '')
}

function parameters(path: string, spec: EndpointSpec, components: Record<string, JsonSchema>) {
  const declared = spec.params?.shape ?? {}
  return [
    ...pathParameterNames(path).map((name) => ({
      name,
      in: 'path',
      required: true,
      schema: declared[name] ? convert(declared[name], components) : { type: 'string' },
    })),
    ...Object.entries(spec.query?.shape ?? {}).map(([name, schema]) => ({
      name,
      in: 'query',
      required: !schema.safeParse(undefined).success,
      schema: convert(schema, components),
    })),
    ...(spec.actor ? actorHeaders.map((header) => ({ ...header, in: 'header' })) : []),
  ]
}

const jsonContent = (schema: JsonSchema) => ({ 'application/json': { schema } })

function operationId(method: string, route: string): string {
  const words = route.split(/[^A-Za-z0-9]+/).filter(Boolean)
  return [
    method.toLowerCase(),
    ...words.map((word) => word[0]?.toUpperCase() + word.slice(1)),
  ].join('')
}

function operation(key: string, spec: EndpointSpec, components: Record<string, JsonSchema>) {
  const [method = '', route = ''] = key.split(' ')
  const path = route.replaceAll(/:(\w+)/g, '{$1}')
  const status = spec.status ?? 200
  const described = parameters(route, spec, components)
  return {
    path,
    method: method.toLowerCase(),
    operation: {
      operationId: operationId(method, route),
      summary: spec.summary,
      ...(described.length > 0 ? { parameters: described } : {}),
      ...(spec.body
        ? {
            requestBody: {
              required: true,
              content: jsonContent(convert(spec.body, components)),
            },
          }
        : {}),
      responses: {
        [status]: {
          description: statusDescriptions[status],
          content: jsonContent(convert(spec.response, components)),
        },
        default: {
          description: 'Any other status: the reason the request was refused.',
          content: jsonContent(convert(errorResponse, components)),
        },
      },
    },
  }
}

/** The OpenAPI 3.1 document of the published API, generated from `endpoints`. */
export function openApiDocument(): OpenApiDocument {
  const schemas: Record<string, JsonSchema> = {}
  const paths: OpenApiDocument['paths'] = {}
  for (const [key, spec] of Object.entries<EndpointSpec>(endpoints)) {
    const { path, method, operation: described } = operation(key, spec, schemas)
    paths[path] = { ...paths[path], [method]: described }
  }
  const text = JSON.stringify({
    openapi: '3.1.0',
    info: {
      title: 'Durable agent coordinator API',
      version: '0.0.0',
      description:
        "The published HTTP API of the agents and the coordinator, as the console uses it. Everything a domain contributes is an opaque JSON object here. All paths are relative to the coordinator's `/api`.",
    },
    servers: [{ url: '/api' }],
    paths,
    components: { schemas: sorted(schemas) },
  })
  return JSON.parse(text.replaceAll(schemaRefPrefix, componentRefPrefix)) as OpenApiDocument
}

function sorted(schemas: Record<string, JsonSchema>): Record<string, JsonSchema> {
  return Object.fromEntries(Object.entries(schemas).sort(([a], [b]) => a.localeCompare(b)))
}
