# Asking Jev whether a menu item goes with the basket

Date: 2026-12-01

Context: ticket [01](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/restaurant-page/issues/01-jev-goes-with-sources.md) of [Restaurant page and Jev top-ups](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/restaurant-page/map.md). Terms follow [`intent-search/GLOSSARY.md`](../../intent-search/GLOSSARY.md). Question types and the one-noul-per-thing pattern are in [jev-multi-answer.md](./jev-multi-answer.md) and are not repeated here. Question wording is left to ticket 02. No live Jev calls were made.

## TL;DR

- **Basket shape.** `state` may be a string, an object or an array. TypeSafe says to use an object for most requests, so each part has a name that questions can point at with a backticked path such as `` `basket[0]` `` ([State](https://docs.typesafe.ai/concepts/state.md), [Primitives](https://docs.typesafe.ai/primitives.md)). No source compares accuracy or tokens between shapes.
- **No pairing pattern.** No page read documents "goes with", complementing or pairing. The closest documented shape is one `noul` per candidate, all in one request, with the candidate in that question's `instructions` ([Noul](https://docs.typesafe.ai/primitives/noul.md)).
- **Query beside the basket.** The docs give no guarantee that a `state` field a question does not name is ignored. They say unrelated content lowers accuracy and to send only what the question needs ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).
- **Limits.** About 6 nouls and a few names are far under 64k per request and 32k per question. Price is $0.042 per million input tokens, output free ([Models](https://docs.typesafe.ai/models.md)). No latency is guaranteed.

## 1. How to put the basket in `state`

`state` is "a string, JSON object, or array" ([State](https://docs.typesafe.ai/concepts/state.md)). The OpenAPI schema is the same: `string | object | array`, required ([OpenAPI](https://api.typesafe.ai/openapi.json), `SystemOneRequest.state`). So are the JS SDK ([SystemOneRequest](https://docs.typesafe.ai/sdk/javascript/api/interfaces/SystemOneRequest.md), [EntryType](https://docs.typesafe.ai/sdk/javascript/api/type-aliases/EntryType.md)) and the Python SDK, which does not accept `None` ([Questions](https://docs.typesafe.ai/sdk/python/api/types/questions.md)).

| Shape | Example | What the docs say |
|---|---|---|
| Text | `"ไก่ทอด, ข้าวเหนียว"` | "A string is suitable when the use case is simple and requires only one piece of text" ([State](https://docs.typesafe.ai/concepts/state.md)). A string has no keys, so there is no path to point at (inference). |
| Array of names | `["ไก่ทอด", "ข้าวเหนียว"]` | Listed as useful for "A sequence of messages or records" ([State](https://docs.typesafe.ai/concepts/state.md)). A top-level array has no key that says it is a basket, so the question has to say so (inference). |
| Object with a name list | `{"basket": ["ไก่ทอด", "ข้าวเหนียว"]}` | "Use an object for most requests so each part of the state has a descriptive name" ([State](https://docs.typesafe.ai/concepts/state.md)). A question can name `` `basket` `` or `` `basket[0]` `` ([Primitives](https://docs.typesafe.ai/primitives.md#reference-specific-fields)). TypeSafe's own example sends a list of names as `{"items": [...]}` and asks about `` `items[i]` `` ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)). |
| Structured fields | `{"basket": [{"name": "ไก่ทอด", "food_types": ["ไก่ทอด"]}]}` | Nested JSON is encouraged ([How to build](https://docs.typesafe.ai/concepts/how-to-build-with-system-one.md)). Records are an intended use of objects ([State](https://docs.typesafe.ai/concepts/state.md)). Every extra field costs tokens, and see the filtering advice below. |

Rules that apply to any shape:

- "Put related information together when the decision requires comparing those parts" ([State](https://docs.typesafe.ai/concepts/state.md)).
- "Send only the fields the question needs"; "Accuracy falls as the state grows with content unrelated to the decision" ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).
- Keep arithmetic in code; Jev also does not count reliably ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)). So prices, the basket total and the minimum spend are not Jev's job.
- Every question in a request sees the same `state` ([State](https://docs.typesafe.ai/concepts/state.md)).

**Not covered:** whether a shape changes answers or token count, how a list of nouns is read compared with a sentence, and how large a list can be before accuracy drops.

## 2. Is there a pattern for pairing or recommending?

**No pairing or complementing pattern was found.** Searched: the docs index ([llms.txt](https://docs.typesafe.ai/llms.txt)) and the full docs dump (https://docs.typesafe.ai/llms-full.txt) for terms such as "goes with", "complement", "pair", "basket", "bundle" and "recommend". "Recommendations" appears as a use of ranking, pointing to the re-ranking cookbook ([Use cases](https://docs.typesafe.ai/concepts/use-case-map.md)). The [shopping cart cookbook](https://docs.typesafe.ai/cookbooks/cart_from_primitives.md) reads which menu items an order sentence mentions. It does not suggest items to add.

Documented shapes nearest to this task, against one `noul` per candidate in one request:

| Shape | Where documented | Fit for "goes with the basket" (inference unless cited) |
|---|---|---|
| **One `noul` per candidate, one request.** Shared state, candidate in each question's `instructions`. | [Noul, structured instructions](https://docs.typesafe.ai/primitives/noul.md#structured-instructions): a resume in `state`, one record per question, "all the records are checked in one request". [Film cookbook](https://docs.typesafe.ai/cookbooks/infinite_cardinality_choice.md): one noul per film, up to 300 per request. | The basket takes the resume's place and each candidate a record's place. Each gets its own probability. |
| **Candidates in `state` too**, question points at `` `items[i]` `` | [Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md) counting example | Works, but every question then sees every candidate ([State](https://docs.typesafe.ai/concepts/state.md)). |
| **One request per pair**, sorted by the noul | [Re-ranking](https://docs.typesafe.ai/cookbooks/rerank_typesafe.md): `state={"query_excerpt", "candidate_passage"}` | Same idea, but one call per candidate. TypeSafe advises one request when questions share a state ([Primitives](https://docs.typesafe.ai/primitives.md#ask-multiple-questions-together)). |
| **One `choice` over the candidates** | [Line-by-line search](https://docs.typesafe.ai/cookbooks/semantic_find.md), [Airbnb demo](https://docs.typesafe.ai/demos/airbnb-listing-search.md) shortlist step | Probabilities are relative and sum to 1, so some option ranks first even when none goes with the basket ([Line-by-line search](https://docs.typesafe.ai/cookbooks/semantic_find.md)). |
| **One `score` per candidate** against written levels | [Airbnb demo](https://docs.typesafe.ai/demos/airbnb-listing-search.md) second step, [Score](https://docs.typesafe.ai/primitives/score.md) | The documented choice for degree, "how well" (below). |

Things the docs say that matter for the noul shape:

- **A noul is not a degree.** It is "the probability that the answer is yes", not a scale of the thing asked about ([Noul](https://docs.typesafe.ai/primitives/noul.md#reading-a-noul)). The [Re-ranking](https://docs.typesafe.ai/cookbooks/rerank_typesafe.md) cookbook still sorts candidates by the noul. Both are TypeSafe's.
- **Make the yes/no boundary unambiguous**, and add `criteria` when it is subtle ([Noul](https://docs.typesafe.ai/primitives/noul.md#writing-a-noul-question)). Jev reads literally ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).
- **Candidate in its own field.** "When a value comes from a database, put it in its own field instead of splicing it into a string template" ([How to build](https://docs.typesafe.ai/concepts/how-to-build-with-system-one.md#use-structure-in-the-questions)). `instructions` may be an object ([OpenAPI](https://api.typesafe.ai/openapi.json), `NoulQuestion.instructions`). The repo's `relatednessQuestion` splices the name into a string (`intent-search/src/constants.js`).
- **Question IDs are not sent to the model** ([Primitives](https://docs.typesafe.ai/primitives.md)), so the candidate must appear in `instructions` or `state`.
- **Questions do not see each other** ([Primitives](https://docs.typesafe.ai/primitives.md)). Inference: a noul per candidate judges that candidate against the basket only, not whether two items of one top-up go with each other.

Request shape for the first row, with the wording left blank:

```json
{
  "model": "jev-1.13.0",
  "state": { "basket": ["<name>", "<name>"] },
  "questions": {
    "m0": { "type": "noul", "instructions": { "candidate": "<name>", "question": "<ticket 02, naming `basket` and `candidate`>" } },
    "m1": { "type": "noul", "instructions": { "candidate": "<name>", "question": "<ticket 02>" } }
  }
}
```

## 3. Can the query sit beside the basket?

**The docs do not say it is safe.** What they do say:

- Every question sees the whole `state` ([State](https://docs.typesafe.ai/concepts/state.md)). No field in the request schema hides part of it from one question ([OpenAPI](https://api.typesafe.ai/openapi.json), `SystemOneRequest`, `NoulQuestion`).
- A backticked path makes it "clear which parts of a structured state should inform each judgment" ([Primitives](https://docs.typesafe.ai/primitives.md#reference-specific-fields)). This is guidance for pointing at fields. It does not promise that other fields have no effect.
- Unrelated detail "acts as a distractor"; "send only the fields the question needs" ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)). "Give each question only the context it needs" ([How to build](https://docs.typesafe.ai/concepts/how-to-build-with-system-one.md)).
- Content in `state` that frames the matter can move an answer. The page says this about adversarial content ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md#adversarial-content)).

Inference: leaving the query out of this request is the only documented way to be sure it does not steer. The map already says Jev does not favour menu items related to the query, and unwanted food types can be dropped in code. If a later question in the same request needs the query, [Line-by-line search](https://docs.typesafe.ai/cookbooks/semantic_find.md) shows the query going into that question's `instructions` while `state` stays unchanged.

**Not covered:** any measurement of how much an unreferenced field moves an answer. Testing it would take a live comparison with and without `query`.

## 4. Limits, cost and latency for about 6 nouls

The seed has 20 restaurants with 4 to 6 menu items each (`intent-search/seed/restaurants.jsonl`). With one menu item already in the basket, that is at most 5 candidates.

| What | Documented | Source |
|---|---|---|
| Per-request context | 64k tokens: `state` plus all questions | [Models](https://docs.typesafe.ai/models.md#context-length) |
| Per-question context | 32k tokens: `state` plus any one question | same |
| Number of questions | no separate limit | same |
| How `state` counts | ingested once; counts once against each limit | [Models](https://docs.typesafe.ai/models.md#context-length), [Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md) |
| Long context | 262k with a header; slower and less accurate; not needed here | [Models](https://docs.typesafe.ai/models.md#long-context) |
| Over the context limit | `400` with `max_tokens_exceeded` | [Errors](https://docs.typesafe.ai/api/errors.md) |
| Body size and nesting | 32 MiB; 64 levels in `state`, `instructions`, `criteria` | [Errors](https://docs.typesafe.ai/api/errors.md#request-rules) |
| Input price | $0.042 per million tokens; output free; same for 1.13 and 1.14 | [Models](https://docs.typesafe.ai/models.md) |
| Token count | returned as `usage.input_tokens` | [OpenAPI](https://api.typesafe.ai/openapi.json), `Usage` |
| Rate limits | per organization, tokens and requests per second; numbers only in the console; `429` | [Models](https://docs.typesafe.ai/models.md#rate-limits) |

Latency figures TypeSafe publishes. None is a guarantee, and none is for this request:

- "Most calls complete in about 100 ms" ([How to build](https://docs.typesafe.ai/concepts/how-to-build-with-system-one.md)). The use-case page says about 150 ms ([Use cases](https://docs.typesafe.ai/concepts/use-case-map.md)).
- Mean 97 ms and $0.000045 per call: one claim, 14 nouls, `jev-1.14.0` ([Self-consistency: nouls](https://docs.typesafe.ai/cookbooks/consistency_noul_cookbook.md)).
- Median 144 ms with 1 question and 151 ms with 45 on one test page ([Content audits](https://docs.typesafe.ai/demos/content-audit.md)).
- Adding questions "barely changes the response time" ([Primitives](https://docs.typesafe.ai/primitives.md#ask-multiple-questions-together)).

The repo's own calls took 239 to 546 ms ([jev-multi-answer.md](./jev-multi-answer.md), section 3).

**Estimate (inference, not measured).** The repo measured about 130 input tokens per relatedness question (12 cost 1,563; `intent-search/PIPELINE.md`, Known issues). Six similar nouls with a short basket would be roughly 800 to 1,000 input tokens, about $0.00004 per request. Longer wording or structured fields raise it.

**Model version.** The repo pins `jev-1.13.0` (A8). The newest is `jev-1.14.0`, whose changelog lists "better multilingual support" ([Changelog](https://docs.typesafe.ai/changelog.md)). The 97 ms figure above is from 1.14.

## 5. Not covered by the sources

- Any pairing, complement or add-on recommendation pattern.
- Accuracy or token differences between basket shapes.
- Whether an unreferenced `state` field changes an answer.
- Judging a set of menu items as one top-up.
- Thai, or food knowledge: no page read says how well Jev knows what Thai foods are eaten together. The changelog does not name the languages that improved.
- A latency guarantee or percentile, and how tokens are counted for Thai text.
- A cut-off for this judgment. The general starting point is 0.7 yes and 0.3 no ([Noul](https://docs.typesafe.ai/primitives/noul.md#reading-a-noul)).

## Sources

Repo (read at commit `5dedc31`): `intent-search/src/jev.js`, `intent-search/src/constants.js`, `intent-search/seed/restaurants.jsonl`, `intent-search/PIPELINE.md`, [jev-multi-answer.md](./jev-multi-answer.md).

TypeSafe (first-party), fetched 2026-12-01:
- OpenAPI spec v0.2.0: https://api.typesafe.ai/openapi.json
- https://docs.typesafe.ai/llms.txt and https://docs.typesafe.ai/llms-full.txt
- https://docs.typesafe.ai/concepts/state.md
- https://docs.typesafe.ai/concepts/how-to-build-with-system-one.md
- https://docs.typesafe.ai/concepts/use-case-map.md
- https://docs.typesafe.ai/primitives.md
- https://docs.typesafe.ai/primitives/noul.md
- https://docs.typesafe.ai/primitives/score.md
- https://docs.typesafe.ai/models.md
- https://docs.typesafe.ai/model-jaggedness.md
- https://docs.typesafe.ai/changelog.md
- https://docs.typesafe.ai/api/errors.md
- https://docs.typesafe.ai/cookbooks/cart_from_primitives.md
- https://docs.typesafe.ai/cookbooks/semantic_find.md
- https://docs.typesafe.ai/cookbooks/rerank_typesafe.md
- https://docs.typesafe.ai/cookbooks/infinite_cardinality_choice.md
- https://docs.typesafe.ai/cookbooks/consistency_noul_cookbook.md
- https://docs.typesafe.ai/demos/airbnb-listing-search.md
- https://docs.typesafe.ai/demos/content-audit.md
- https://docs.typesafe.ai/sdk/javascript/api/interfaces/SystemOneRequest.md
- https://docs.typesafe.ai/sdk/javascript/api/type-aliases/EntryType.md
- https://docs.typesafe.ai/sdk/python/api/types/questions.md
