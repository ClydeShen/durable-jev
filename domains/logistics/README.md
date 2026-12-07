# Logistics domain

`@durable-jev/domain-logistics`: decides whether a customer's order may be released for carriage.
It is the reference domain of the rule core. Its words are in [GLOSSARY.md](GLOSSARY.md); how to
write a domain is in the [domain guide](../../packages/domain-contract/guide.md).

## Coverage

- Rule pack: policy `policy-v1`, the rules and parameters in [materials](materials/); every rule
  kind is used. R29 (transport reservation) is the only rule written as code
  ([evaluator](src/evaluators/transport-reservation.ts)).
- Cases: `LOG-001` to `LOG-008` in `materials/cases/`, each with the answers a scripted judge
  replays and the scripted changes and incident the console offers.
- Investigation: `reroute` finds replacement capacity when a carrier cancels a leg. Tools:
  `get-case`, `search-capacity-offers`, `check-plan`; `read-case-evidence` and
  `submit-evidence-draft` serve the evidence-draft evaluation.

## Agents

`order-coordination` (owns R40, the completion gate), `cargo-assurance`, `transport-planning`
(owns the reroute investigation and R29), `commercial-control`, `destination-compliance`.

## Roles

`transportPlanner`, `complianceReviewer`, `qualityReviewer`, `commercialManager`,
`warehouseOperator`, `dispatcher` (completes the order after R40 passes), `technicalEvaluator`.

## Known limits

- The entry form covers the order's own fields; cargo items and legs are not entered in it.
- The materials keep the old field names (`evaluator`, `semantic`, `shipment`);
  the domain reads them as the contract's names and never edits them.
- Rule scopes `cargoItem` and `leg` carry `cargoItemId` and `legId`, the shape stored and shown today.
- An agent hosts at most one investigation.

Check it with `pnpm build` and `pnpm domain:check logistics`.
