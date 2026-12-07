# Logistics

The first domain: deciding whether a customer's order may leave the warehouse. It uses the rule
core's terms from [GLOSSARY.md](../../GLOSSARY.md) and adds only its own. Its words follow the
shipment release policy, the domain's source document.

## Language

**Order**:
Logistics' case: one customer's goods with one or more cargo items and one to three legs. Each
rule applies to the whole order, to each cargo item or to each leg.
_Avoid_: shipment (the policy uses it as a synonym for order)

**Release**:
Logistics' word for completion: the dispatcher's decision that ends the order, taken only while
the order is releasable.
_Avoid_: dispatch (as the name of this step), ship, send out

**Releasable**:
The state of an order whose current revision has passed R40: every check on the order has passed
and the dispatcher may release it. Any change to the order makes it not releasable until R40
passes again.
_Avoid_: cleared, ready to dispatch

**Dispatched**:
The state of an order after its release: it may leave the site and no further decision is taken
on it.
_Avoid_: released (as the state), completed (in logistics wording), shipped
