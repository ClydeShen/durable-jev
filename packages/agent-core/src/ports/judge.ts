/**
 * Judge port: answers one question about a case's facts with a validated judgement, `choice` or
 * `noul`, with probabilities in [0, 1] and labels from the question's options.
 *
 * `judgementEvaluator` validates every answer: a malformed answer becomes an `ERROR` result of
 * the rule, never a pass. A judge that throws (a rejected provider request, an unknown scripted
 * question) gives `ERROR` too and is not retried.
 *
 * Adapters: `ScriptedJudge` (offline, by question id), `JevJudge` (Jev HTTP API) and the
 * structured-output judge, all in `@durable-jev/model-providers`.
 */
export type { Judge } from '@durable-jev/model-providers'
