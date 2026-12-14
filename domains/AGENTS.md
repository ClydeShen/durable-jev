# Working on a domain

A domain is one industry's contribution to the rule core. Each folder here is `domains/<id>/`.

1. Read [packages/domain-contract/guide.md](../packages/domain-contract/guide.md): layout, steps,
   one section per extension point and evaluation kind.
2. Then read the contract, which is the truth:
   [domain-contract.api.d.ts](../packages/domain-contract/domain-contract.api.d.ts).
3. Copy the shape of the runnable example,
   [the minimal domain](../packages/domain-contract/src/test-fixtures/minimal/).
4. Check your work: `pnpm build`, then `pnpm domain:check <id>`. Every error names the contract
   type, the path, the rule id and the valid values. Exit code 0 means valid and every case ran.

Import only `@durable-jev/domain-contract`; never another domain or a rule-core package. Do not
edit `materials/` unless you own it. If you need a rule-core change, record it as a domain-contract
defect instead of working around it. Use the words of [GLOSSARY.md](../GLOSSARY.md).

For the logistics domain UI, read [logistics/ui/AGENTS.md](logistics/ui/AGENTS.md).
