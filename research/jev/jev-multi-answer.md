# Getting several answers from Jev for one question

Date: 2026-11-27

Context: the intent search Jev parser (`intent-search/`). Terms follow [`intent-search/GLOSSARY.md`](../../intent-search/GLOSSARY.md) and the root [`GLOSSARY.md`](../../GLOSSARY.md).

## TL;DR

- **Problem.** For "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" the unwanted food type answer has one chosen option. Expected: เบอร์เกอร์/พิซซ่า and ข้าวมันไก่. In a test call Jev chose ข้าวมันไก่ (.75) and gave เบอร์เกอร์/พิซซ่า only .21. With the current exclusion rule, that leaves the พิซซ่า menu items shown at match confidence .73 (section 3).
- **Jev has no multi-select.** The API has four question types, `noul`, `choice`, `score` and `box`. A `choice` "selects one option", its answer has one `choice` string, and its probabilities sum to 1. There is no other mode or endpoint (live OpenAPI spec; Python SDK 0.7.5; docs). TypeSafe's own answer for "several things apply" is to ask one question per thing and combine the answers in code.
- **Recommendation: one `noul` per food type for the unwanted question, all in the Jev parser's existing single request.** That is 15 yes/no questions next to the `type` choice: still one call per search, about the same latency, about 4× the input tokens (well under a cent). Each food type gets its own probability, so the types no longer compete for one probability. This is TypeSafe's documented pattern for a checklist (one Noul per condition, many in one request). It is the same shape this branch's relatedness spec already uses (one `noul` per menu item name). PIPELINE.md already says a fix "needs a change to the exclusion rule or to the shape of the unwanted question".
- **It worked in a test, but only after a wording change.** Wording 1 gave ข้าวมันไก่ .96 but เบอร์เกอร์/พิซซ่า only .41. Wording 2 asked about "at least one food in the food type" and gave .78 and .90: both chosen at 0.5. The A2 wording needs tuning on the planted cases before this ships.
- **Runner-up: TypeSafe's shrinking-options loop** (the shopping-cart cookbook): re-ask the `choice` without the options already found until it picks ไม่มี. It found both food types in 3 sequential calls (about 1 s). It costs one extra round trip per unwanted food type, changes the `raw` shape, and leaves no probability for every option.

## 1. How the Jev parser calls Jev today

| What | Where |
|---|---|
| Endpoint `https://api.typesafe.ai/v1/systemone`, 10 s timeout | `intent-search/src/jev.js:5-6` |
| Request body `{ state: { query }, model: JEV_MODEL, questions: JEV_QUESTIONS }` | `intent-search/src/jev.js:10-14` (`parseJev`), line 11 |
| One `POST` with `Authorization: Bearer <key>`, error handling for no key, network, timeout, non-2xx | `intent-search/src/jev.js:18-46` (`askJev`) |
| Model pinned to `jev-1.13.0` (A8) | `intent-search/src/constants.js:74` |
| Two questions, both `type: 'choice'`: `type` (15 food types + `unspecified`) and `unwanted` (15 food types + `none`), Thai instructions and criteria, English keys | `intent-search/src/constants.js:77-94` |
| Answer options per question | `intent-search/src/constants.js:39-42` |
| Reading the response: for each question, `probabilities` → P per option, `confidence` → question confidence, `[a.choice]` → `chosen` | `intent-search/src/jev.js:54-62` (`toAnswers`), line 59 |
| Answer shape `{ chosen, confidence, probabilities }` shared with the Regex parser | `intent-search/src/jev.js:50-52` (`makeAnswer`) |

`chosen` is already an array in the answer contract (`intent-search/src/search.js:6`), and the Regex parser fills it with several food types (`search.js:66-68`). Only the Jev parser is limited to one, because Jev returns one `choice` (`jev.js:59`).

The search itself reads `probabilities`, not `chosen` (`search.js:96-121`):

- Type factor: P of the item's food types plus P(`unspecified`), capped at 1 (`search.js:106`).
- Exclusion factor: 1 minus the largest unwanted share of the item's food types. The unwanted share of t is (1 − P(`none`)) × P(t) / top, where top is the highest P over the 15 food types (`search.js:98-101, 107`). Dividing by top is a workaround for one `choice` spreading one probability across several unwanted food types. PIPELINE.md shows that split moving between calls and making a live test fail about 2 runs in 5 (`intent-search/PIPELINE.md:74-83, 164`).

The sibling project calls Jev through the official Python SDK instead: `build_request` (`comment-moderation/jev.py:136`) and `ask_jev` → `TypeSafeClient.system_one(state, questions)` (`comment-moderation/jev.py:140-145`). It sends the same `{state, model, questions}` shape.

## 2. Does Jev support multi-select natively? No.

Each source agrees:

- **Live OpenAPI spec** (`https://api.typesafe.ai/openapi.json`, v0.2.0, fetched 2026-11-27):
  - There are two paths only, `/v1/models` and `/v1/systemone`.
  - `Question` is a `oneOf` on `type`: `noul`, `choice`, `score`, `box`.
  - `ChoiceQuestion` is "A question that selects one option from the choices you define", and `criteria` allows up to 255 options (`maxProperties: 255`).
  - `ChoiceAnswer.choice` is one `string`: "The name of the choice with the highest probability". Its `probabilities` "sum to approximately 1".
  - The spec has no "multi" field or option anywhere; the word appears only in `multipart`.
- **Python SDK 0.7.5**, installed in `comment-moderation/.venv`:
  - Its wire models are "generated by datamodel-codegen" from that same `openapi.json` (`typesafe_sdk/_schemas/models.py:1-2`).
  - `ChoiceAnswer.choice: str` (`models.py:47-66`).
  - The question union is `Noul | Choice | Score | Box` (`models.py:238-241`; `_core/question_types.py:167-172`).
- **JS SDK docs**: `ChoiceResponse.choice: keyof T & string`, "The selected label" ([ChoiceResponse](https://docs.typesafe.ai/sdk/javascript/api/interfaces/ChoiceResponse.md)).
- **Docs**: "A Choice is a System One question type for selecting one option from a defined set" ([Choice](https://docs.typesafe.ai/primitives/choice.md)). `probabilities`: "The sum of all values is 1" (same page). The [model changelog](https://docs.typesafe.ai/changelog.md) lists no multi-label type for Jev 1.13 or 1.14. The [models page](https://docs.typesafe.ai/models.md) lists Jev 1.13's question types as "Choice, Score, Noul".

What TypeSafe recommends instead:

- **One Noul per condition, many in one request.** "For a checklist of conditions, ask many Noul questions in one request: one question per condition, and the code decides what the combination means" ([Noul](https://docs.typesafe.ai/primitives/noul.md)).
- **Answers are independent.** "Every question in a request sees the same state, is evaluated independently". "There is no limit on the number of questions in a request"; only the 64k per-request and 32k per-question context limits apply ([Primitives](https://docs.typesafe.ai/primitives.md), [Models](https://docs.typesafe.ai/models.md)). "Unlike the Choice probabilities, the Noul probability doesn't depend on the other options" ([Line-by-line search](https://docs.typesafe.ai/cookbooks/semantic_find.md)).
- **Batch questions into one call.** TypeSafe says batching 13 questions into one call was "12.2x cheaper and 11.8x faster" than 13 calls, "with no change in answers" ([Parallel questions](https://docs.typesafe.ai/cookbooks/parallel_questions.md); TypeSafe's own measurement on a different task).
- **Loop when the count is unknown.** "A `Choice` question returns one option, not a whole cart". The shopping-cart cookbook repeats a Choice, removes each found item, and stops on a `nothing_else` option ([Shopping cart](https://docs.typesafe.ai/cookbooks/cart_from_primitives.md)).
- **Read a second option's share.** The Choice page's own example code sends a copy to "a second team with a real share of the probability" (P > 0.25) ([Choice](https://docs.typesafe.ai/primitives/choice.md)).

## 3. Test calls

Six calls in total, all with state `{ query: "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" }` and model `jev-1.13.0`. The current call goes through `parseJev` itself. The others use the same endpoint and headers from a scratch script outside the repo. Each approach ran once, so these show behaviour; they do not measure accuracy.

**Current (`parseJev`, 1 call, 546 ms, 1,323 input tokens).**

```
unwanted: chosen ["chicken_rice"], confidence 0.73
  chicken_rice 0.75 · burger_pizza 0.21 · none 0.04 · all others 0
type: chosen ["unspecified"], confidence 1
```

Under the current exclusion rule (`search.js:100-101`), the unwanted share of burger_pizza is (1 − .04) × .21 / .75 = .27. Its exclusion factor is therefore .73. With type factor 1, the เบอร์เกอร์/พิซซ่า menu items are shown at match confidence .73, above the 0.5 cut (A6). The task report said Jev picked พิซซ่า; this call picked ข้าวมันไก่. The single pick moves between calls.

**Candidate: one `noul` per food type, all in one request (15 questions).**

Wording 1, 415 ms, 3,566 input tokens:
- instructions: `ผู้ค้นหาบอกว่าไม่ต้องการอาหารประเภท "<label>" ใช่ไหม? ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค`
- criteria true: `ข้อความค้นหาบอกว่าไม่เอา ไม่ใช่ หรือไม่อยากกิน <label>`
- criteria false: `ไม่ได้บอกว่าไม่ต้องการ <label>`

```
chicken_rice 0.96 · burger_pizza 0.41 · fried_chicken 0.09 · fried_rice 0.08 · others 0.03-0.05
≥ 0.5: [chicken_rice]   (misses burger_pizza)
```

Wording 2, 366 ms, 4,391 input tokens. It asks about "at least one food in the food type":
- instructions: `ผู้ค้นหาบอกว่าไม่ต้องการอาหารอย่างน้อยหนึ่งอย่างในประเภท "<label>" ใช่ไหม? ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค`
- criteria true: `ข้อความค้นหาบอกว่าไม่เอา ไม่ใช่ หรือไม่อยากกิน อาหารอย่างใดอย่างหนึ่งใน <label>`
- criteria false: `ไม่ได้บอกว่าไม่ต้องการอาหารใดใน <label>`

```
burger_pizza 0.90 · chicken_rice 0.78 · fried_chicken 0.26 · fried_rice 0.09 · others 0.04-0.07
≥ 0.5: [chicken_rice, burger_pizza]
```

Wording 1 likely missed because the food type label is "เบอร์เกอร์/พิซซ่า" and the query rules out พิซซ่า only. That cause is a guess; it was not tested further. Wording 2 also raised ไก่ทอด to .26, probably from the ไก่ in ข้าวมันไก่.

**Candidate: shrinking-options loop (3 sequential calls, about 1.0 s total, about 920 input tokens each).**

Each call asks the unwanted `choice` (A2 wording + "ประเภทที่พบแล้ว: …, ถ้ามีหลายประเภทที่เหลือ ให้เลือกประเภทที่กล่าวถึงก่อน"), with the options already found removed:

```
call 1: 16 options → burger_pizza 0.73 (chicken_rice 0.24, none 0.03)   407 ms
call 2: 15 options → chicken_rice 0.77 (none 0.20)                       352 ms
call 3: 14 options → none 0.88                                           239 ms
found: [burger_pizza, chicken_rice]
```

## 4. Options compared

"Calls" counts Jev calls per search for the parser, before relatedness.

| Option | Calls | Latency | Accuracy risk | Code change in intent-search |
|---|---|---|---|---|
| **A. Threshold the existing `choice` probabilities** (chosen = every option with P ≥ some share of top) | 1 (no change) | no change | **High.** One probability is split, so each of N unwanted food types gets about 1/N and the split moves between calls (`PIPELINE.md:83, 164`). The exclusion rule already does this normalisation (`search.js:98-101`) and still let พิซซ่า through at .73 in the test. | `toAnswers` (`jev.js:54-62`) only. It fixes the card's `chosen`, not the search. |
| **B. One `noul` per food type in the same request** (recommended) | 1 (no change) | about the same: 366-415 ms against 546 ms in the tests; TypeSafe says added questions "barely" change response time ([Primitives](https://docs.typesafe.ai/primitives.md)) | **Medium.** Each food type is judged on its own, so there is no split. But the result depends on wording (.41 against .90 above) and a word inside another food type's name can leak in (ไก่ทอด .26). No `confidence` field on a Noul. | `JEV_QUESTIONS` (A2), `toAnswers`, the exclusion factor in `matchMenuItems`, `QuestionCard`, tests, PIPELINE.md. See section 5. |
| **C. One `noul` per food type, one request each** | 15 | 15 round trips (parallel or not) | Same answers as B, since questions are independent ([Primitives](https://docs.typesafe.ai/primitives.md)) | Same as B, plus 15 requests and 15 raw pairs. Strictly worse than B. TypeSafe measured 12.2× cost and 11.8× latency for 13 split calls on its own task ([Parallel questions](https://docs.typesafe.ai/cookbooks/parallel_questions.md)). Not tested here. |
| **D. Shrinking-options loop** ([Shopping cart](https://docs.typesafe.ai/cookbooks/cart_from_primitives.md)) | K + 1 sequential for K unwanted food types (3 here). The first call can still carry `type`. | about 0.25-0.4 s per extra call, in series. With the relatedness call that is 3+ calls in series, each with a 10 s timeout. | **Medium.** Each step is still a forced `choice`. In call 2, ไม่มี got .20 against the real answer. Errors compound. It needs a call cap (the cookbook uses `MAX_ITEM_REQUESTS = 6`). | `parseJev` becomes a loop. `raw` becomes a list (page raw panel, `main.jsx:92-97`, and the `raw.request` test at `search.test.js:142`). `toAnswers`. There is no single P per option any more, so the exclusion factor needs a new rule. |
| **E. Combined (powerset) options in one `choice`** | 1 | no change | **High.** Probability spreads over overlapping combinations. | All subsets would be 2^15 = 32,768 options, over the 255-option limit (OpenAPI `maxProperties: 255`). Singles plus pairs plus ไม่มี is 121 options and fits, but three or more unwanted food types cannot be expressed. Not tested. **Not viable.** |
| **F. A `score` for "how many unwanted food types" + top-N `choice` probabilities** | 1 | no change | **High.** Two noisy answers have to agree. `score` allows at most 10 levels (OpenAPI `ScoreQuestion.criteria.maxItems: 10`). Not tested. | `JEV_QUESTIONS`, `toAnswers`, exclusion factor. |
| **G. Split the query into clauses first, one `choice` per clause** | 1 (clauses as structured state) | no change | **High.** Jev cannot split text, since it never writes free text (root `GLOSSARY.md`, "Jev"). A code split on กับ / และ / , fails on "…ไก่ทอดพิซซ่า", which has no conjunction and no spaces (`PIPELINE.md:164`). Not tested. | A new splitter (another regex layer), `parseJev` state, `toAnswers`. |
| **H. Another Jev mode or endpoint** | none | none | **Does not exist.** The only paths are `/v1/models` and `/v1/systemone`. The long-context and images headers change limits and inputs, not the answer shape (OpenAPI; [Models](https://docs.typesafe.ai/models.md)). | none |

## 5. Recommended approach: B, one `noul` per food type in the parser's single request

Why B:
- It keeps one Jev call per search.
- It removes the probability split at its source, which PIPELINE.md says a fix needs (`PIPELINE.md:164`).
- It follows TypeSafe's checklist guidance ([Noul](https://docs.typesafe.ai/primitives/noul.md)).
- It mirrors the relatedness question this branch is adding: one `noul` per item, ASCII question keys mapped back in code (`docs/issues/relatedness/spec.md`, "Relatedness request shape").

Changes, smallest that works:

1. **`intent-search/src/constants.js:77-94` (`JEV_QUESTIONS`, A2).** Replace the `unwanted` choice with one `noul` per `FOOD_TYPES` key, generated from the map, keyed e.g. `unwanted_<foodType>`. Question IDs are not sent to the model ([Primitives](https://docs.typesafe.ai/primitives.md)), so the wording must name the food type. Start from wording 2 above and tune it.
   ```js
   const unwantedQuestion = (label) => ({ type: 'noul', instructions: `…"${label}"…`, criteria: { true: '…', false: '…' } });
   export const JEV_QUESTIONS = {
     type: { /* unchanged */ },
     ...Object.fromEntries(Object.entries(FOOD_TYPES).map(([k, label]) => [`unwanted_${k}`, unwantedQuestion(label)])),
   };
   ```
   `UNWANTED_OPTIONS` (`constants.js:40`) can keep `none` as an option the code derives, so the answer shape and the Regex parser stay the same.
2. **`intent-search/src/jev.js:54-62` (`toAnswers`).** Build the `unwanted` answer from the 15 `noul` values:
   - P(t) = `response.answers['unwanted_' + t].noul`;
   - `chosen` = the food types with P(t) ≥ a new threshold adjust point (A13, since A11 and A12 are taken by the relatedness spec), or `['none']` when there are none;
   - `confidence`: a Noul has none ([Noul](https://docs.typesafe.ai/primitives/noul.md)), so this needs a decision (see open questions).
   Keep the "no answer for q" error for a missing noul.
3. **`intent-search/src/search.js:96-108` (`matchMenuItems`).** Exclusion factor becomes `1 − max over the item's food types of P(t)`. Drop `top` and the `none` term (`search.js:98-101`). They existed only to undo the `choice` split. Update the contract comment (`search.js:5-9`). `parseRegex` (`search.js:65-73`) needs no change: its unwanted P is 0 for every food type, so the exclusion factor stays 1.
4. **`intent-search/src/main.jsx:119-150` (`QuestionCard`).** Line 126 reads `JEV_QUESTIONS[q].instructions`, which no longer exists for `unwanted`. It needs a card text and a decision on what line 136 shows as question confidence. Lines 135 and 141 already handle several `chosen`.
5. **`intent-search/src/search.test.js`.**
   - Line 142 (`raw.request.questions` keys `['type', 'unwanted']`) changes to the 16 keys.
   - Line 158 still holds if `none` stays in `UNWANTED_OPTIONS`.
   - Add a live planted case for "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่": no `burger_pizza` and no `chicken_rice` menu items shown.
   - Re-run the flaky "…ไก่ทอดพิซซ่า" case at lines 161-166. Whether it becomes stable is not verified.
6. **Docs.**
   - `intent-search/PIPELINE.md`: chart 2 (unwanted · choice → 15 nouls), chart 4 (exclusion formula and worked example), the Known issues bullet at line 164.
   - `intent-search/GLOSSARY.md`: "Question confidence" if the unwanted answer has none.

Cost: in the tests, the 15 nouls alone took 3,566-4,391 input tokens, against 1,323 for today's two choices. A merged request would be about 5,000 tokens. That is an estimate, not measured. At $0.042 per million input tokens ([Models](https://docs.typesafe.ai/models.md)), it is about $0.0002 per search.

## 6. Open questions and what is not verified

- **Wording (A2).** Two wordings, one query, one call each. Before choosing, run the nouls on every live planted case: "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", "ไก่ทอดไม่รีบ", "ไก่ทอดราคาไม่แพง", "ไม่เอาไก่ทอด เอาข้าวผัด", "…ไก่ทอดพิซซ่า", and a few runs each to see the spread. Not done here: the task allowed only the example query.
- **Combined food types.** เบอร์เกอร์/พิซซ่า, ลาบ/น้ำตก, หมูแดง/หมูกรอบ, สุกี้/ชาบู and ซูชิ/ญี่ปุ่น each hold two foods. Should "ไม่ใช่พิซซ่า" hide burgers? It does today, and wording 2 keeps that. This is a product decision, not a Jev one.
- **Leaks into other food types.** Wording 2 gave ไก่ทอด .26. That keeps ไก่ทอด menu items at match confidence about .74: shown under the 0.5 cut, but **hidden by the relatedness gate (0.8)** this branch plans (`docs/issues/relatedness/spec.md`). The same gate would also hide the .73 พิซซ่า items from the current call. That would mask today's bug without fixing the answer.
- **Threshold and question confidence for the unwanted answer.** Options are 0.5, or TypeSafe's suggested 0.7 / 0.3 band ([Noul](https://docs.typesafe.ai/primitives/noul.md) example `YES = 0.7`, `NO = 0.3`). The confidence could be derived from the nouls or left out. Not decided.
- **Stability between calls.** Each approach ran once. The current single pick visibly moves (this call: ข้าวมันไก่; the reported call: พิซซ่า). Whether the nouls move less is not measured.
- **The `type` question.** It has the same one-pick limit (`search.test.js:135`, "ข้าวไก่ทอด" split .59 / .41). The type factor already sums probabilities, so the harm is smaller. The same noul pattern would apply. Out of scope here.
- **Merged-request token count and latency** (type choice + 15 nouls): estimated, not measured.

## Sources

Repo (read at commit `5feb1c3`):
- `intent-search/src/jev.js:5-6, 10-14, 18-46, 50-52, 54-62`
- `intent-search/src/constants.js:39-42, 74, 77-94`
- `intent-search/src/search.js:5-9, 65-73, 96-121`
- `intent-search/src/main.jsx:92-97, 119-150`
- `intent-search/src/search.test.js:135, 142, 156-166`
- `intent-search/PIPELINE.md:36, 74-83, 164`
- `docs/issues/relatedness/spec.md` (gate 0.8, one `noul` per menu item name)
- `comment-moderation/jev.py:136-145`
- `comment-moderation/.venv/lib/python3.14/site-packages/typesafe_sdk/_schemas/models.py:1-2, 47-86, 109-116, 238-241` and `_core/question_types.py:167-172` (typesafe-sdk 0.7.5)

TypeSafe (first-party), fetched 2026-11-27:
- OpenAPI spec: https://api.typesafe.ai/openapi.json
- Docs index: https://docs.typesafe.ai/llms.txt
- https://docs.typesafe.ai/primitives.md
- https://docs.typesafe.ai/primitives/choice.md
- https://docs.typesafe.ai/primitives/noul.md
- https://docs.typesafe.ai/patterns/fan-out.md
- https://docs.typesafe.ai/patterns/companion-noul.md
- https://docs.typesafe.ai/cookbooks/cart_from_primitives.md
- https://docs.typesafe.ai/cookbooks/semantic_find.md
- https://docs.typesafe.ai/cookbooks/parallel_questions.md
- https://docs.typesafe.ai/models.md
- https://docs.typesafe.ai/changelog.md
- https://docs.typesafe.ai/sdk/javascript/api/interfaces/ChoiceResponse.md

Test calls: six live calls to `POST /v1/systemone` on 2026-11-27, outputs in section 3.
