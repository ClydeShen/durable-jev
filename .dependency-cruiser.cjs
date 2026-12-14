/**
 * Architecture boundaries, checked by `pnpm boundaries`. Dependencies point inward: apps, tools and
 * the eval runner compose packages; packages never reach outward, and the pure core (contracts,
 * rule engine) does no IO. Cross-package imports go through the package entry only.
 */
const ioModules = '^(express|better-sqlite3|pino|node:(fs|net|http|https|child_process))$'

/** A workspace package, whether the import resolved to its folder or only to its name. */
const workspacePackage = (names) => [`^packages/(${names})/`, `^@durable-jev/(${names})$`]

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Import cycles hide the real dependency direction; invert one edge or split the module.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'packages-stay-inward',
      severity: 'error',
      comment: 'A package must not depend on an app, tool, the eval runner or a spike.',
      from: { path: '^packages/' },
      to: { path: '^(apps|tools|eval/runner|spikes)/' },
    },
    {
      name: 'apps-are-independent',
      severity: 'error',
      comment: 'Apps share code through packages, never by importing each other.',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/', pathNot: '^apps/$1/' },
    },
    {
      name: 'pure-core-does-no-io',
      severity: 'error',
      comment:
        'contracts and rule-engine are pure: no storage, servers, logging or other packages with IO.',
      from: { path: '^packages/(contracts|rule-engine)/src/' },
      to: {
        path: [
          ioModules,
          ...workspacePackage(
            'store|service-kit|agent-transport|agent-harness|agent-core|logistics|model-providers',
          ),
        ],
      },
    },
    {
      name: 'harness-knows-no-business',
      severity: 'error',
      comment:
        'The investigation harness is generic; business tools are handed to it by logistics.',
      from: { path: '^packages/agent-harness/src/' },
      to: { path: workspacePackage('contracts|logistics|agent-core|rule-engine') },
    },
    {
      name: 'console-imports-only-published-api',
      severity: 'error',
      comment:
        'The console renders from the published HTTP API contract only; it imports no rule-core, domain or other workspace package.',
      from: { path: '^apps/web/src/' },
      to: {
        path: ['^packages/', '^@durable-jev/', '^domains/'],
        pathNot: ['^packages/(agent-api|agent-client)/', '^@durable-jev/(agent-api|agent-client)$'],
      },
    },
    {
      name: 'domain-ui-imports-only-published-api',
      severity: 'error',
      comment:
        'A domain UI renders from the published HTTP API contract only; it imports no rule-core package, no domain package and no other domain.',
      from: { path: '^domains/([^/]+)/ui/src/' },
      to: {
        path: ['^packages/', '^@durable-jev/', '^domains/'],
        pathNot: [
          '^packages/(agent-api|agent-client)/',
          '^@durable-jev/(agent-api|agent-client)$',
          '^domains/$1/ui/',
        ],
      },
    },
    {
      name: 'agent-client-imports-only-agent-api',
      severity: 'error',
      comment:
        'The shared HTTP client package depends only on the published API contract, never on rule-core or domain packages.',
      from: { path: '^packages/agent-client/src/' },
      to: {
        path: ['^packages/', '^@durable-jev/', '^domains/'],
        pathNot: ['^packages/(agent-api|agent-client)/', '^@durable-jev/(agent-api|agent-client)$'],
      },
    },
    {
      name: 'rule-core-imports-no-domain',
      severity: 'error',
      comment:
        'Rule-core packages stay domain-neutral; apps compose domains by package name at the edge.',
      from: { path: '^packages/' },
      to: {
        path: ['^domains/', '^@durable-jev/domain-'],
        pathNot: '^@durable-jev/domain-contract$',
      },
    },
    {
      name: 'domain-contract-stays-pure',
      severity: 'error',
      comment:
        'domain-contract is the only rule-core package a domain sees, so it may depend only on the pure contracts and rule-engine packages.',
      from: {
        path: '^packages/domain-contract/src/',
        pathNot: ['^packages/domain-contract/src/test-fixtures/', '\\.test\\.ts$'],
      },
      to: {
        path: ['^packages/', '^@durable-jev/', '^domains/'],
        pathNot: [
          '^packages/(contracts|rule-engine|domain-contract)/',
          '^@durable-jev/(contracts|rule-engine|domain-contract)$',
        ],
      },
    },
    {
      name: 'domain-imports-only-contract',
      severity: 'error',
      comment:
        'A domain is self-contained: it reaches the rule core only through domain-contract and never relies on another domain. Cross-domain work goes through A2A.',
      from: { path: '^domains/([^/]+)/src/' },
      to: {
        path: ['^packages/', '^@durable-jev/', '^domains/'],
        pathNot: ['^packages/domain-contract/', '^@durable-jev/domain-contract$', '^domains/$1/'],
      },
    },
    {
      name: 'only-through-package-entry',
      severity: 'error',
      comment:
        'Import another package through its entry (index.ts) or a role entry it publishes as a subpath export (agent-core ports and adapters), not its internal modules.',
      from: { path: '^(packages|apps|tools|eval)/([^/]+)/' },
      to: {
        path: '^packages/[^/]+/',
        pathNot: [
          '^packages/$2/',
          '^packages/[^/]+/(dist/index\\.(js|d\\.ts)|src/index\\.ts)$',
          '^packages/agent-core/(dist|src)/(ports|adapters)/index\\.(js|d\\.ts|ts)$',
        ],
      },
    },
    {
      name: 'agent-core-ports-are-leaves',
      severity: 'error',
      comment:
        'Ports are what a host implements; they import no adapter, service, investigation or assembly code.',
      from: { path: '^packages/agent-core/src/ports/' },
      to: { path: '^packages/agent-core/src/(adapters|services|investigation|assembly)/' },
    },
    {
      name: 'agent-core-adapters-import-only-ports',
      severity: 'error',
      comment:
        'Adapters implement ports; they may import ports but not services, investigation or assembly.',
      from: { path: '^packages/agent-core/src/adapters/' },
      to: { path: '^packages/agent-core/src/(services|investigation|assembly)/' },
    },
    {
      name: 'agent-core-services-stay-below-investigation',
      severity: 'error',
      comment:
        'Services (what a host calls) use ports and adapters; the investigation desk and assembly build on them, not the reverse.',
      from: { path: '^packages/agent-core/src/services/' },
      to: { path: '^packages/agent-core/src/(investigation|assembly)/' },
    },
    {
      name: 'agent-core-investigation-stays-below-assembly',
      severity: 'error',
      comment:
        'Assembly composes the investigation desk; the desk never reaches back into assembly.',
      from: { path: '^packages/agent-core/src/investigation/' },
      to: { path: '^packages/agent-core/src/assembly/' },
    },
    {
      name: 'tests-stay-in-tests',
      severity: 'error',
      comment: 'Production code must not import test files.',
      from: { pathNot: '\\.test\\.tsx?$' },
      to: { path: '\\.test\\.tsx?$' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.typecheck.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'types', 'default'],
    },
  },
}
