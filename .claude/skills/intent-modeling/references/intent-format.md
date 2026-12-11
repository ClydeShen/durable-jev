# INTENT format

INTENT is the project's intent model in one JSON file. It records what each actor's situation should become, why, and the limits on it. Requirements, solutions, plans and progress stay outside it.

```json
{
  "id": "order-status-intent",
  "title": "Order status intent",
  "updated": "2026-01-31",
  "sources": [
    {
      "id": "source-support-talk",
      "date": "2026-01-31",
      "kind": "user",
      "quote": "Support spends half its day answering 'where is my order?'. I want customers to find out without contacting us. Never show an address to a stranger. No live chat: we tried it and could not staff it."
    },
    {
      "id": "source-late-orders",
      "date": "2026-01-31",
      "kind": "general-agreement",
      "summary": "The user agreed that the plan bets on customers trusting the status they see, and that customers with late orders will still call."
    },
    {
      "id": "source-agreed-details",
      "date": "2026-01-31",
      "kind": "general-agreement",
      "summary": "The user agreed that support work counts as halved when weekly order-status tickets fall to half the January 2026 average, and that a matching order number and postal code prove a customer placed the order."
    },
    {
      "id": "source-platform-rule",
      "date": "2026-01-31",
      "kind": "user",
      "quote": "The platform team's API gateway accepts HTTPS only, so every link we send must be https."
    }
  ],
  "actors": [
    { "id": "actor-customer", "meaning": "A person who placed an order.", "status": "stated", "basis": ["source-support-talk"] },
    { "id": "actor-support", "meaning": "The support team.", "status": "stated", "basis": ["source-support-talk"] }
  ],
  "problems": [
    {
      "id": "problem-status-questions",
      "meaning": "Support spends much of its time answering order-status questions.",
      "actor": "actor-support",
      "status": "stated",
      "basis": ["source-support-talk"]
    }
  ],
  "intents": [
    {
      "id": "intent-less-status-work",
      "kind": "goal",
      "meaning": "Support handles fewer order-status questions.",
      "state": "active",
      "addresses": ["problem-status-questions"],
      "signal": {
        "observe": "Weekly count of support tickets tagged order-status.",
        "method": "Support ticket tags.",
        "threshold": "At most half of the January 2026 weekly average."
      },
      "status": "endorsed",
      "basis": ["source-support-talk", "source-agreed-details"]
    },
    {
      "id": "intent-customers-self-check",
      "kind": "goal",
      "meaning": "Customers find out where their order is without contacting support.",
      "actor": "actor-customer",
      "state": "active",
      "contributesTo": [
        {
          "intent": "intent-less-status-work",
          "assumptions": ["assumption-status-trusted"],
          "status": "stated",
          "basis": ["source-support-talk"]
        }
      ],
      "status": "stated",
      "basis": ["source-support-talk"]
    }
  ],
  "assumptions": [
    {
      "id": "assumption-status-trusted",
      "meaning": "A customer who sees an accurate status does not contact support about it.",
      "state": "untested",
      "status": "endorsed",
      "basis": ["source-late-orders"]
    }
  ],
  "constraints": [
    {
      "id": "constraint-no-address-to-strangers",
      "meaning": "Order details never show a customer's address to someone who has not proved they placed the order.",
      "origin": { "kind": "decision", "name": "customer privacy" },
      "boundaries": {
        "allows": ["Showing the status after the order number and postal code match."],
        "rejects": ["Showing the delivery address to anyone who has the order number."]
      },
      "status": "endorsed",
      "basis": ["source-support-talk", "source-agreed-details"]
    },
    {
      "id": "constraint-gateway-https",
      "meaning": "Every request through the API gateway uses HTTPS.",
      "origin": { "kind": "component", "name": "api-gateway" },
      "status": "stated",
      "basis": ["source-platform-rule"]
    },
    {
      "id": "constraint-status-links-https",
      "meaning": "Every order status link sent to a customer starts with https://.",
      "derivedFrom": ["constraint-gateway-https"],
      "status": "stated",
      "basis": ["source-platform-rule"]
    }
  ],
  "exclusions": [
    {
      "id": "exclusion-live-chat",
      "meaning": "The project does not offer live chat for order questions.",
      "reason": "The team tried it and could not staff it.",
      "status": "stated",
      "basis": ["source-support-talk"]
    }
  ],
  "obstacles": [
    {
      "id": "obstacle-late-orders",
      "meaning": "Customers whose order is late contact support even when they can see its status.",
      "obstructs": ["intent-less-status-work"],
      "state": "open",
      "status": "endorsed",
      "basis": ["source-late-orders"]
    }
  ]
}
```

## Fields

Every entry has `id`, `meaning`, `status` and `basis`. The file has `id`, `title`, `updated`, `sources` and `intents`. Add every other array, and every optional field, only when it holds something.

| Array         | Entry fields beyond the common ones                                                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sources`     | `date`, `kind`, `quote` (kind `user`) or `summary` (other kinds), optional `translatedFrom`. No `meaning` or `status`.                                                                                                                      |
| `actors`      | None.                                                                                                                                                                                                                                       |
| `problems`    | `actor`: the actor who has the problem.                                                                                                                                                                                                     |
| `intents`     | `kind` (`goal` or `quality`), `state` (`active` or `achieved`). Optional: `actor` (whose behavior changes), `addresses` (problem IDs), `contributesTo`, `assumptions` (assumption IDs the intent itself relies on), `signal`, `boundaries`. |
| `assumptions` | `state` (`untested`, `holds` or `broken`). Optional `evidence`: what showed the state.                                                                                                                                                      |
| `constraints` | Exactly one of `origin` or `derivedFrom`. Optional: `appliesTo` (intent IDs; without it the constraint applies everywhere), `reason`, `boundaries`, `predicate`.                                                                            |
| `exclusions`  | `reason`. Optional `requests`: links to each request for the same idea.                                                                                                                                                                     |
| `tradeoffs`   | `between`: two intent IDs that pull against each other. Optional `precedence`: `{ "first": "<intent ID>", "reason": "..." }`.                                                                                                               |
| `obstacles`   | `obstructs` (intent IDs), `state` (`open` or `resolved`). Optional `resolvedBy`: intent or constraint IDs.                                                                                                                                  |
| `retired`     | `id`, `meaning`, `reason`, `basis`, and at most one of `replacedBy` (one ID that takes its place) or `consider` (several candidate IDs, after a split or a change of concept). An abandoned entry has neither. No `status`.                 |

- **Intent:** a change in an actor's situation that stays true when the solution changes. A deliverable is not an intent. A **goal** has a clear achieved state. A **quality** only has a direction, such as "less effort", and has no threshold.
- **`contributesTo`:** a list of `{ "intent", "status", "basis" }` with optional `assumptions`. It says that achieving this intent helps achieve the other one. Links run one way and form no cycle.
- **`signal`:** `observe` (what changes, for whom) and `method` (how to observe it). Add `threshold` only for a goal with a clear pass level.
- **`origin`:** where a root rule natively comes from: `{ "kind": "component", "name": "<part of the system>" }` such as a service, data store or form; `{ "kind": "external", "name": "<outside party>" }` such as a law, a vendor or a platform; or `{ "kind": "decision" }` for the user's own product decision, with an optional `name` for its area. The origin is where the rule must change; `basis` only says where you learned it.
- **`derivedFrom`:** the rules this one follows from, so it changes when they change. Each item is an INTENT constraint or intent ID, a registry ID such as `R-0007`, or a code location such as `db/schema.sql#comments.body`. Record a derived rule only when the code does not show the link, such as a form limit hard-coded to match a database column.
- **`predicate`:** a precise condition over observable states, for a constraint the user marks as critical.
- **`boundaries`:** `{ "allows": [...], "rejects": [...] }` with one concrete example in each list you include.
- **Assumption:** save one only when the user accepts that the project relies on it.
- **Exclusion:** record one when the user rejects a relevant direction with a lasting reason. "Not now" is a deferral and belongs in the tracker.
- **Trade-off:** record one when the user accepts that two intents pull against each other, and the precedence when they decide it.
- **`reviewed`** (optional, any entry except sources): the date the user last confirmed the entry.

## Relation meanings

Derive from the model by these rules, and by no others:

- **Chain:** `contributesTo` is transitive. An intent's chain is the intent and every intent it contributes to, directly or through others.
- **Purpose:** an intent serves every problem that an intent on its chain `addresses`, and the actors who have those problems.
- **Risk:** an intent rests on the `assumptions` of each intent on its chain and of each link on it. Only `untested` and `broken` ones are risks. An `open` obstacle that obstructs an intent on the chain stands in the way of the whole chain.
- **Blast radius:** a rule changes at its root. Everything `derivedFrom` it, directly or through other rules, changes with it. A constraint constrains the intents in its `appliesTo`; without `appliesTo`, every intent.
- **Conflict:** relying on a `broken` assumption conflicts with it; a `holds` or `untested` one does not. A proposal that does what an exclusion rules out conflicts with it. Dropping an intent takes purpose from every intent that contributes to it, and an `achieved` intent conflicts with being dropped.

## Provenance

| Evidence                                    | Source `kind`       | Source text | Status     |
| ------------------------------------------- | ------------------- | ----------- | ---------- |
| The user said it                            | `user`              | `quote`     | `stated`   |
| An agent worded it, and the user agreed     | `general-agreement` | `summary`   | `endorsed` |
| An agent suggested it, without confirmation | `agent-proposal`    | `summary`   | `proposed` |

An entry's `status` is the weakest of its parts. A `stated` entry can summarize or translate its source but adds nothing to it. When any part, such as a signal, a boundary example or a predicate, says more than the user's quote, that part needs a `general-agreement` source, and the entry is at most `endorsed`. For a translated quote, set `translatedFrom` to the original language. Save only `stated` and `endorsed` entries; `proposed` appears only in drafts. `state` is separate from `status`: it says where an intent, assumption or obstacle stands, not who confirmed it.

Keep secrets and unnecessary personal data out of the file. For a sensitive source, use a short summary.

**Done when** the JSON is valid, each ID is unique across active and retired entries, each reference exists and is active, no `proposed` entry remains, and the user has confirmed the exact content.
